import type { LinkedLore, ProjectLoreEntry } from "../services/loreService.ts";
import { isEffectivelyPublic } from "./visibility.ts";

// Each entry that may be opened from this page, by its id
export type LinkedLoreById = Map<string, LinkedLore>;

export function getLinkedLoreById(linkedLore: LinkedLore[], isReaderView: boolean): LinkedLoreById {
  const shown = isReaderView ? linkedLore.filter(isEffectivelyPublic) : linkedLore;
  return new Map(shown.map((lore) => [lore.id, lore]));
}

type ListedLore = Pick<ProjectLoreEntry, "id" | "title" | "category" | "is_public" | "project_id">;

// The entries of one project, as a link knows them
export function toLinkedLore(entries: ListedLore[], { id, title, is_public }: LinkedLore["project"]): LinkedLore[] {
  return entries
    .filter((entry) => entry.project_id === id)
    .map((entry) => ({
      id: entry.id,
      title: entry.title,
      category: entry.category,
      is_public: entry.is_public,
      project: { id, title, is_public },
    }));
}

// After a rename in the sidebar, links to that entry or project on the open page follow. A name never
// comes without its visibility, or the new name of a private entry could pass for a public one.
export function withCurrentNames(linkedLore: LinkedLore[], project: LinkedLore["project"] | null, entries: ListedLore[]) {
  if (!project) {
    return linkedLore;
  }

  const listed = new Map(toLinkedLore(entries, project).map((lore) => [lore.id, lore]));
  return linkedLore.map((lore) => {
    const isInProject = lore.project.id === project.id;
    return listed.get(lore.id) ?? (isInProject ? { ...lore, project: { ...lore.project, title: project.title } } : lore);
  });
}

// Visitors read the name the writer placed on the page, not the newer one of a private entry
export function getVisitorsNameNote(lore: LinkedLore, label: string) {
  return !isEffectivelyPublic(lore) && label && label !== lore.title ? `Visitors read “${label}”` : undefined;
}
