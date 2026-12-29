import { supabase } from "../../../lib/supabase.ts";
import { isValidUuid } from "../../../shared/utils/isValidUuid.ts";

const FOLDER_COLUMNS = "id, project_id, parent_id, name, created_at, updated_at";

export type LoreFolder = Awaited<ReturnType<typeof createFolder>>;

// RLS gives visitors only the folders on the way to public lore, so private folder names never leak
async function getFoldersByProject(projectId: string | null | undefined) {
  if (!isValidUuid(projectId)) {
    return [];
  }

  const { data, error } = await supabase
    .from("lore_folders")
    .select(FOLDER_COLUMNS)
    .eq("project_id", projectId);

  if (error) {
    throw error;
  }

  return data;
}

async function createFolder(projectId: string, name: string, parentId: string | null = null) {
  const { data, error } = await supabase
    .from("lore_folders")
    .insert({ project_id: projectId, name, parent_id: parentId })
    .select(FOLDER_COLUMNS)
    .single();

  if (error) {
    throw error;
  }

  return data;
}

// Returns null when no row was renamed: the folder doesn't exist or isn't the user's
async function renameFolder(id: string, name: string) {
  if (!isValidUuid(id)) {
    return null;
  }

  const { data, error } = await supabase
    .from("lore_folders")
    .update({ name })
    .eq("id", id)
    .select(FOLDER_COLUMNS)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

// The database moves its entries to Unfiled and its subfolders up one level. Returns null when
// nothing was deleted: the folder doesn't exist or isn't the user's
async function deleteFolder(id: string) {
  if (!isValidUuid(id)) {
    return null;
  }

  const { data, error } = await supabase
    .from("lore_folders")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

export const folderService = { getFoldersByProject, createFolder, renameFolder, deleteFolder };
