// For lists: the excerpt instead of the whole text, which can be 50,000 characters long
export const LORE_LIST_COLUMNS =
  "id, author_id, project_id, folder_id, title, category, excerpt, tags, image_url, is_public, created_at, updated_at";

interface AppreciationRows {
  appreciations?: { count: number }[];
}

// Supabase returns the count as appreciations: [{ count: 3 }]; cards need appreciation_count: 3.
export function withAppreciationCount<Row extends AppreciationRows>({ appreciations, ...entry }: Row) {
  return { ...entry, appreciation_count: appreciations?.[0]?.count ?? 0 };
}
