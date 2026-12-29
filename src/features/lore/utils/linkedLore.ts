import type { LinkedLore } from "../services/loreService.ts";
import { isEffectivelyPublic } from "./visibility.ts";

// Each entry that may be opened from this page, by its id
export type LinkedLoreById = Map<string, LinkedLore>;

export function getLinkedLoreById(linkedLore: LinkedLore[], isReaderView: boolean): LinkedLoreById {
  const shown = isReaderView ? linkedLore.filter(isEffectivelyPublic) : linkedLore;
  return new Map(shown.map((lore) => [lore.id, lore]));
}

// After a rename in the sidebar, links to that entry or project on the open page follow
export function withCurrentNames(
  linkedLore: LinkedLore[],
  project: { id: string; title: string } | null,
  entries: { id: string; title: string }[],
) {
  const titles = new Map(entries.map((entry) => [entry.id, entry.title]));

  return linkedLore.map((lore) => ({
    ...lore,
    title: titles.get(lore.id) ?? lore.title,
    project: project && lore.project.id === project.id ? { ...lore.project, title: project.title } : lore.project,
  }));
}

// Visitors read the name the writer placed on the page, not the newer one of a private entry
export function getVisitorsNameNote(lore: LinkedLore, label: string) {
  return !isEffectivelyPublic(lore) && label && label !== lore.title ? `Visitors read “${label}”` : undefined;
}
