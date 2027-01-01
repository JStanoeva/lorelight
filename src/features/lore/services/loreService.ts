import type { TablesInsert } from "../../../lib/database.types.ts";
import { supabase } from "../../../lib/supabase.ts";
import type { ErrorLike } from "../../../shared/utils/getErrorMessage.ts";
import { isValidUuid } from "../../../shared/utils/isValidUuid.ts";
import { ALL_CATEGORIES } from "../constants/categories.ts";
import { DEFAULT_SORT } from "../constants/sortOptions.ts";
import { LORE_LIST_COLUMNS, withAppreciationCount } from "../utils/loreRows.ts";
import type { CatalogFilters } from "../utils/catalogFilters.ts";
import type { LorePayload } from "../utils/loreChanges.ts";
import { toSearchTerm } from "../utils/searchTerm.ts";

// A project's own list also knows the places its writer gave the entries, and enough to show the top
// of an entry's page before its words have arrived
const PROJECT_LORE_COLUMNS = `${LORE_LIST_COLUMNS}, position, hides_cover` as const;

// What a link to an entry shows
const LINK_COLUMNS =
  "id, title, category, is_public, project:projects!lore_entries_project_id_fkey!inner(id, title, is_public)";
const FOUND_LINKS_MAX = 20;

// The ids of 100 entries still fit into one address. More links than MAX_LINKS stay plain names.
const LINKS_PER_REQUEST = 100;
const MAX_LINKS = 300;
const LINKS_TIMEOUT_MS = 5000;
// The next save waits for the one before it
const SAVE_TIMEOUT_MS = 30_000;
// Renewing the login can take forever when a laptop has just woken up
const LOGIN_TIMEOUT_MS = 15_000;
// The database's own code for "somebody saved a newer version in the meantime"
const NEWER_VERSION = "PT409";

export interface PublicLoreQuery extends Partial<CatalogFilters> {
  limit?: number;
}

// Read from the queries below, so the types always match the columns they select.
export type PublicLoreEntry = Awaited<ReturnType<typeof getPublicLore>>[number];
export type ProjectLoreEntry = Awaited<ReturnType<typeof getLoreByProject>>[number];
export type LoreDetails = NonNullable<Awaited<ReturnType<typeof getLoreById>>>;
export type LinkedLore = Awaited<ReturnType<typeof getLinkedLore>>[number];
export type AuthorLoreEntry = Awaited<ReturnType<typeof getLoreByAuthor>>[number];

// Row Level Security would also return the user's own private entries, so both public rules are
// explicit filters; `!inner` drops entries whose project is filtered out.
async function getPublicLore({ q = "", category = "", sort = DEFAULT_SORT, limit }: PublicLoreQuery = {}) {
  let query = supabase
    .from("lore_entries")
    .select(
      `${LORE_LIST_COLUMNS},
      project:projects!lore_entries_project_id_fkey!inner(id, title),
      author:profiles!lore_entries_author_id_fkey(id, username, display_name),
      appreciations(count)`,
    )
    .eq("is_public", true)
    .eq("project.is_public", true);

  if (ALL_CATEGORIES.some((item) => item.value === category)) {
    query = query.eq("category", category);
  }

  // toSearchTerm replaces the characters that would break the filter, so it's safe to insert here.
  const term = toSearchTerm(q);

  // A search made only of those characters (e.g. "%", now "_") returns nothing, rather than a
  // wildcard that matches the whole catalog.
  if (q.trim() && !term.replace(/_/g, "").trim()) {
    return [];
  }

  if (term) {
    // Tags only hold letters, numbers, spaces and hyphens, so a term with "_" can't equal one.
    const tagFilter = term.includes("_") ? "" : `,tags.cs.{"${term.toLowerCase()}"}`;
    query = query.or(`title.ilike.%${term}%,description.ilike.%${term}%${tagFilter}`);
  }

  // Entries saved in one statement share the same created_at; ordering by id after it keeps
  // them in the same order on every request.
  query = query.order("created_at", { ascending: sort === "oldest" }).order("id");

  if (limit) {
    query = query.limit(limit);
  }

  const { data, error } = await query;

  if (error) {
    throw error;
  }

  return data.map(withAppreciationCount);
}

// Row Level Security decides what comes back: everything for the owner, public lore for visitors.
async function getLoreByProject(projectId: string | null | undefined) {
  if (!isValidUuid(projectId)) {
    return [];
  }

  const { data, error } = await supabase
    .from("lore_entries")
    .select(PROJECT_LORE_COLUMNS)
    .eq("project_id", projectId);

  if (error) {
    throw error;
  }

  return data;
}

// Row Level Security decides what comes back, as above. The project's is_public lets the owner's
// cards tell "private" from "hidden" (a public entry in a private project).
async function getLoreByAuthor(authorId: string | undefined) {
  if (!isValidUuid(authorId)) {
    return [];
  }

  const { data, error } = await supabase
    .from("lore_entries")
    .select(
      `${LORE_LIST_COLUMNS},
      project:projects!lore_entries_project_id_fkey(id, title, is_public),
      author:profiles!lore_entries_author_id_fkey(id, username, display_name),
      appreciations(count)`,
    )
    .eq("author_id", authorId)
    .order("created_at", { ascending: false })
    .order("id");

  if (error) {
    throw error;
  }

  return data.map(withAppreciationCount);
}

// When a login can't be renewed, a request goes out as a guest's, and the answer lacks the hidden
// fields without saying so. The next save would delete them. `authorId`: only for this writer.
async function checkLogin(authorId?: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const lateAnswer = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new TypeError("The login wasn't renewed in time.")), LOGIN_TIMEOUT_MS);
  });
  const { data, error } = await Promise.race([supabase.auth.getSession(), lateAnswer]).finally(() => clearTimeout(timer));
  if (error) {
    throw error;
  }
  if (authorId && data.session?.user.id !== authorId) {
    throw new Error("The writer isn't logged in any more.");
  }
}

// Returns null when the entry doesn't exist or Row Level Security hides it from the user.
// `body` holds the fields that visitors may read. `whole` also has the hidden ones: the database
// gives it only to the writer, and only while something is hidden.
async function getLoreById(id: string | undefined, signal?: AbortSignal) {
  if (!isValidUuid(id)) {
    return null;
  }

  await checkLogin();

  const query = supabase
    .from("lore_entries")
    .select(
      `${LORE_LIST_COLUMNS}, description, body, hides_cover,
      whole:lore_full_bodies(body),
      author:profiles!lore_entries_author_id_fkey(id, username, display_name),
      project:projects!lore_entries_project_id_fkey(id, title, is_public),
      folder:lore_folders!lore_entries_folder_fkey(id, name),
      appreciations(count)`,
    )
    .eq("id", id);
  // With a signal it's the autosave that asks, and it tries again itself
  const { data, error } = await (signal ? query.abortSignal(signal).retry(false) : query).maybeSingle();

  if (error) {
    throw error;
  }

  return data ? withAppreciationCount(data) : null;
}

// While the entry is being written, where nothing else could be saved until there's an answer
async function getLatestLore({ id, author_id }: Pick<LoreDetails, "id" | "author_id">) {
  await checkLogin(author_id);
  return getLoreById(id, AbortSignal.timeout(SAVE_TIMEOUT_MS));
}

// The entries that a page links to. Row Level Security leaves out those the reader may not open.
async function getLinkedLore(ids: string[]) {
  const groups: string[][] = [];
  for (let start = 0; start < Math.min(ids.length, MAX_LINKS); start += LINKS_PER_REQUEST) {
    groups.push(ids.slice(start, Math.min(start + LINKS_PER_REQUEST, MAX_LINKS)));
  }

  const signal = AbortSignal.timeout(LINKS_TIMEOUT_MS);
  const answers = await Promise.all(
    groups.map((group) =>
      supabase
        .from("lore_entries")
        .select(LINK_COLUMNS)
        .in("id", group)
        .abortSignal(signal),
    ),
  );

  return answers.flatMap(({ data, error }) => {
    if (error) {
      throw error;
    }

    return data;
  });
}

// Everything the user has written, to link to. Without a name there's nothing to show as a link.
async function getOwnLinkableLore(authorId: string) {
  const { data, error } = await supabase
    .from("lore_entries")
    .select(LINK_COLUMNS)
    .eq("author_id", authorId)
    .neq("title", "")
    .order("title")
    .order("id");

  if (error) {
    throw error;
  }

  return data;
}

// Other people's public lore, by its title
async function findLinkableLore(authorId: string, text: string) {
  const term = toSearchTerm(text);
  if (!term.replaceAll("_", "").trim()) {
    return [];
  }

  const { data, error } = await supabase
    .from("lore_entries")
    .select(LINK_COLUMNS)
    .neq("author_id", authorId)
    .eq("is_public", true)
    .eq("project.is_public", true)
    .ilike("title", `%${term}%`)
    .order("title")
    .order("id")
    .limit(FOUND_LINKS_MAX);

  if (error) {
    throw error;
  }

  return data;
}

// The database also checks that the project is the user's own
async function createLore(lore: TablesInsert<"lore_entries">) {
  const { data, error } = await supabase.from("lore_entries").insert(lore).select(PROJECT_LORE_COLUMNS).single();

  if (error) {
    throw error;
  }

  return data;
}

// Saves only over this version of the entry. Null when there's a newer one by now, or when the entry
// is gone.
async function saveLore(entry: Pick<LoreDetails, "id" | "author_id" | "updated_at">, changes: LorePayload) {
  const { id, author_id, updated_at } = entry;
  await checkLogin(author_id);

  const { data, error } = await supabase
    .from("lore_entries")
    .update(changes)
    .eq("id", id)
    .eq("updated_at", updated_at)
    .select(PROJECT_LORE_COLUMNS)
    .abortSignal(AbortSignal.timeout(SAVE_TIMEOUT_MS))
    .maybeSingle();

  if ((error as ErrorLike | null)?.code === NEWER_VERSION) {
    return null;
  }
  if (error) {
    throw error;
  }

  return data;
}

// Returns the saved entry, or null when no row was updated: it doesn't exist or isn't the user's
async function renameLore(id: string, title: string) {
  if (!isValidUuid(id)) {
    return null;
  }

  const { data, error } = await supabase
    .from("lore_entries")
    .update({ title })
    .eq("id", id)
    .select(PROJECT_LORE_COLUMNS)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

// It stands last in the new folder. Returns the saved entry, or null like renameLore
async function moveLore(id: string, folderId: string | null) {
  if (!isValidUuid(id)) {
    return null;
  }

  const { data, error } = await supabase
    .from("lore_entries")
    .update({ folder_id: folderId, position: null })
    .eq("id", id)
    .select(PROJECT_LORE_COLUMNS)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

// Always all the project's lore: the places count from 1
async function setLoreOrder(projectId: string, loreIds: string[]) {
  const { error } = await supabase.rpc("set_lore_order", { project_id: projectId, lore_ids: loreIds });

  if (error) {
    throw error;
  }
}

// The database also deletes the entry's appreciations and Constellation saves.
// Returns null when nothing was deleted: the entry doesn't exist or isn't the user's.
async function deleteLore(id: string) {
  if (!isValidUuid(id)) {
    return null;
  }

  const { data, error } = await supabase
    .from("lore_entries")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

export const loreService = {
  getPublicLore,
  getLoreById,
  getLatestLore,
  getLinkedLore,
  getOwnLinkableLore,
  findLinkableLore,
  getLoreByProject,
  getLoreByAuthor,
  createLore,
  saveLore,
  renameLore,
  moveLore,
  setLoreOrder,
  deleteLore,
};
