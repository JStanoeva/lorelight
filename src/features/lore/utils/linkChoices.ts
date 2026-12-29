import { cleanText } from "../../../shared/utils/cleanText.ts";
import type { LinkedLore } from "../services/loreService.ts";

// What a link can lead to: the open project's lore first, then the writer's other projects. An
// entry can't link to itself.
export function getLinkChoices(ownLore: LinkedLore[], entry: { id: string; project_id: string }, searchText: string) {
  const query = cleanText(searchText).toLowerCase();
  const choices = ownLore.filter(
    (lore) =>
      lore.id !== entry.id && [lore.title, lore.project.title].some((text) => text.toLowerCase().includes(query)),
  );

  const isNear = (lore: LinkedLore) => lore.project.id === entry.project_id;
  return [...choices.filter(isNear), ...choices.filter((lore) => !isNear(lore))];
}
