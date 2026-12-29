import { supabase } from "../../../lib/supabase.ts";
import { isValidUuid } from "../../../shared/utils/isValidUuid.ts";
import { ALL_CATEGORIES } from "../constants/categories.ts";
import { DEFAULT_SORT } from "../constants/sortOptions.ts";
import { LORE_LIST_COLUMNS, withAppreciationCount } from "../utils/loreRows.ts";
import type { CatalogFilters } from "../utils/catalogFilters.ts";
import type { LorePayload } from "../utils/loreValidation.ts";
import { toSearchTerm } from "../utils/searchTerm.ts";

// A project's own list also knows the places its writer gave the entries
const PROJECT_LORE_COLUMNS = `${LORE_LIST_COLUMNS}, position` as const;

export interface PublicLoreQuery extends Partial<CatalogFilters> {
  limit?: number;
}

// Read from the queries below, so the types always match the columns they select.
export type PublicLoreEntry = Awaited<ReturnType<typeof getPublicLore>>[number];
export type ProjectLoreEntry = Awaited<ReturnType<typeof getLoreByProject>>[number];
export type LoreDetails = NonNullable<Awaited<ReturnType<typeof getLoreById>>>;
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

// Returns null when the entry doesn't exist or Row Level Security hides it from the user.
async function getLoreById(id: string | undefined) {
  if (!isValidUuid(id)) {
    return null;
  }

  const { data, error } = await supabase
    .from("lore_entries")
    .select(
      `${LORE_LIST_COLUMNS}, description,
      author:profiles!lore_entries_author_id_fkey(id, username, display_name),
      project:projects!lore_entries_project_id_fkey(id, title, is_public),
      folder:lore_folders!lore_entries_folder_fkey(id, name),
      appreciations(count)`,
    )
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data ? withAppreciationCount(data) : null;
}

// `payload` comes from toLorePayload; the database also checks that the project is the user's own.
async function createLore(payload: LorePayload, authorId: string) {
  const { data, error } = await supabase
    .from("lore_entries")
    .insert({ ...payload, author_id: authorId })
    .select("id")
    .single();

  if (error) {
    throw error;
  }

  return data;
}

// Build `payload` with toLorePayload: it may only hold the columns users are allowed to update.
// Returns null when no row was updated: the entry doesn't exist or isn't the user's.
async function updateLore(id: string, payload: LorePayload) {
  if (!isValidUuid(id)) {
    return null;
  }

  const { data, error } = await supabase
    .from("lore_entries")
    .update(payload)
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

// Returns the saved entry, or null like updateLore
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

// It stands last in the new folder. Returns the saved entry, or null like updateLore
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
  getLoreByProject,
  getLoreByAuthor,
  createLore,
  updateLore,
  renameLore,
  moveLore,
  setLoreOrder,
  deleteLore,
};
