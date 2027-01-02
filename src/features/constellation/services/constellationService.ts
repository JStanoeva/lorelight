import { supabase } from "../../../lib/supabase.ts";
import { isValidUuid } from "../../../shared/utils/isValidUuid.ts";
import { LORE_LIST_COLUMNS } from "../../lore/utils/loreRows.ts";

// Postgres "unique violation": a user can save an entry to their Constellation only once
const ALREADY_EXISTS = "23505";

async function getConstellation(userId: string | undefined) {
  if (!isValidUuid(userId)) {
    return [];
  }

  const { data, error } = await supabase
    .from("constellation_saves")
    .select(
      `id, created_at,
      lore:lore_entries!constellation_saves_lore_id_fkey(
        ${LORE_LIST_COLUMNS}, hides_cover,
        project:projects!lore_entries_project_id_fkey(id, title, is_public),
        author:profiles!lore_entries_author_id_fkey(id, username, display_name)
      )`,
    )
    .eq("user_id", userId)
    // Saves made in one statement share created_at; the id keeps their order stable
    .order("created_at", { ascending: false })
    .order("id");

  if (error) {
    throw error;
  }

  // Row Level Security hides an entry that just turned private (its save is about to be removed),
  // so that save comes back without its lore: leave it out
  return data
    .filter((row) => row.lore !== null)
    .map(({ created_at, lore }) => ({ saved_at: created_at, ...lore }));
}

export type SavedEntry = Awaited<ReturnType<typeof getConstellation>>[number];

// Guests have no user id, so they get false without a request. Saves are readable by everyone,
// so null means "not saved".
async function isSaved(loreId: string, userId: string | null) {
  if (!isValidUuid(loreId) || !isValidUuid(userId)) {
    return false;
  }

  const { data, error } = await supabase
    .from("constellation_saves")
    .select("id")
    .eq("lore_id", loreId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data !== null;
}

// The page's other buttons wait for these two answers
const QUESTION_TIMEOUT_MS = 15_000;

// Before an entry turns private: the database then takes it out of everybody's Constellation
async function isSavedByOthers(loreId: string, authorId: string) {
  const { data, error } = await supabase
    .from("constellation_saves")
    .select("id")
    .eq("lore_id", loreId)
    .neq("user_id", authorId)
    .limit(1)
    .abortSignal(AbortSignal.timeout(QUESTION_TIMEOUT_MS));

  if (error) {
    throw error;
  }

  return data.length > 0;
}

// The same before a whole project turns private
async function isProjectSavedByOthers(projectId: string, ownerId: string) {
  const { data, error } = await supabase
    .from("constellation_saves")
    .select("id, lore:lore_entries!constellation_saves_lore_id_fkey!inner(project_id)")
    .eq("lore.project_id", projectId)
    .neq("user_id", ownerId)
    .limit(1)
    .abortSignal(AbortSignal.timeout(QUESTION_TIMEOUT_MS));

  if (error) {
    throw error;
  }

  return data.length > 0;
}

// The writes get ids from loaded data, never from the URL, so an invalid id is a bug: send nothing

// The database accepts it only for public lore in a public project (otherwise 42501)
async function saveLore(loreId: string, userId: string) {
  if (!isValidUuid(loreId) || !isValidUuid(userId)) {
    return;
  }

  const { error } = await supabase.from("constellation_saves").insert({ lore_id: loreId, user_id: userId });

  // Already saved (e.g. in another tab) is what the user wanted
  if (error && error.code !== ALREADY_EXISTS) {
    throw error;
  }
}

// Deleting nothing (already removed in another tab, or by the database) isn't an error: the goal
// is reached, so the deleted row count isn't checked
async function unsaveLore(loreId: string, userId: string) {
  if (!isValidUuid(loreId) || !isValidUuid(userId)) {
    return;
  }

  const { error } = await supabase
    .from("constellation_saves")
    .delete()
    .eq("lore_id", loreId)
    .eq("user_id", userId);

  if (error) {
    throw error;
  }
}

export const constellationService = {
  getConstellation,
  isSaved,
  isSavedByOthers,
  isProjectSavedByOthers,
  saveLore,
  unsaveLore,
};
