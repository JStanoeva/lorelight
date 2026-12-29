import { supabase } from "../../../lib/supabase.ts";
import { isValidUuid } from "../../../shared/utils/isValidUuid.ts";
import { getLastEditedAt } from "../utils/projectList.ts";
import type { ProjectPayload } from "../utils/projectValidation.ts";

const PROJECT_COLUMNS =
  "id, owner_id, title, description, cover_url, cover_art, genre, format, is_public, created_at, updated_at";

// Read from the queries below, so the types always match the columns they select.
export type ProjectSummary = Awaited<ReturnType<typeof getProjectsByOwner>>[number];
export type ProjectDetails = NonNullable<Awaited<ReturnType<typeof getProjectById>>>;
export type SavedProject = NonNullable<Awaited<ReturnType<typeof updateProject>>>;

interface ListRow {
  updated_at: string;
  lore_entries: { count: number }[];
  newest_entry: { updated_at: string }[];
}

// Supabase returns the count as lore_entries: [{ count: 3 }]. RLS counts, and dates, only the
// entries the viewer may see.
function toSummary<Row extends ListRow>({ lore_entries: loreEntries, newest_entry: newestEntry, ...project }: Row) {
  return {
    ...project,
    lore_count: loreEntries[0]?.count ?? 0,
    last_edited_at: getLastEditedAt(project.updated_at, newestEntry[0]?.updated_at),
  };
}

async function getProjectsByOwner(ownerId: string | undefined) {
  if (!isValidUuid(ownerId)) {
    return [];
  }

  const { data, error } = await supabase
    .from("projects")
    .select(`${PROJECT_COLUMNS}, lore_entries(count), newest_entry:lore_entries(updated_at)`)
    .eq("owner_id", ownerId)
    .order("updated_at", { referencedTable: "newest_entry", ascending: false })
    .limit(1, { referencedTable: "newest_entry" })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });

  if (error) {
    throw error;
  }

  return data.map(toSummary);
}

// Returns null when the project doesn't exist or is someone else's private project
async function getProjectById(id: string | null | undefined) {
  if (!isValidUuid(id)) {
    return null;
  }

  const { data, error } = await supabase
    .from("projects")
    .select(`${PROJECT_COLUMNS}, owner:profiles!projects_owner_id_fkey(id, username, display_name)`)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

async function createProject(payload: ProjectPayload, ownerId: string) {
  const { data, error } = await supabase
    .from("projects")
    .insert({ ...payload, owner_id: ownerId })
    .select(PROJECT_COLUMNS)
    .single();

  if (error) {
    throw error;
  }

  return data;
}

// Returns null when no row was updated: the project doesn't exist or isn't the user's
async function updateProject(id: string, changes: Partial<ProjectPayload>) {
  if (!isValidUuid(id)) {
    return null;
  }

  const { data, error } = await supabase
    .from("projects")
    .update(changes)
    .eq("id", id)
    .select(PROJECT_COLUMNS)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

// Returns null like updateProject
async function renameProject(id: string, title: string) {
  if (!isValidUuid(id)) {
    return null;
  }

  const { data, error } = await supabase
    .from("projects")
    .update({ title })
    .eq("id", id)
    .select("title, updated_at")
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

// The database also deletes its folders and lore. Returns null when nothing was deleted: the
// project doesn't exist or isn't the user's
async function deleteProject(id: string) {
  if (!isValidUuid(id)) {
    return null;
  }

  const { data, error } = await supabase
    .from("projects")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

// One transaction (migration 006), so an entry added meanwhile can't be deleted with the project
// and a failure changes nothing. Returns null like deleteProject
async function moveLoreAndDeleteProject(id: string, targetProjectId: string) {
  if (!isValidUuid(id) || !isValidUuid(targetProjectId)) {
    return null;
  }

  // Moving the lore into the project being deleted would delete it too. Lowercase first: the
  // database treats "ABC…" and "abc…" as the same id
  if (id.toLowerCase() === targetProjectId.toLowerCase()) {
    throw new Error("Choose a different project to move the lore to.");
  }

  const { data: isDeleted, error } = await supabase.rpc("move_lore_and_delete_project", {
    source_project_id: id,
    target_project_id: targetProjectId,
  });

  if (error) {
    throw error;
  }

  return isDeleted ? { id } : null;
}

export const projectService = {
  getProjectsByOwner,
  getProjectById,
  createProject,
  updateProject,
  renameProject,
  deleteProject,
  moveLoreAndDeleteProject,
};
