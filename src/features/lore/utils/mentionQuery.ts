import { closeHistory } from "@tiptap/pm/history";
import type { EditorState } from "@tiptap/pm/state";
import type { Editor } from "@tiptap/react";
import { cleanText, isBlank } from "../../../shared/utils/cleanText.ts";
import type { LinkedLore } from "../services/loreService.ts";

const CHOICES_MAX = 50;

// Stands for everything in a text that isn't a letter, like another mention or the end of a line
const NO_LETTER = "\uFFFC";
// Not in the middle of an email address. ＠ comes from Chinese and Japanese keyboards. The name can
// have spaces, but one right after the @ means that no name is meant.
const TYPED_MENTION = /(?:^|[^\w.%+-])[@＠]((?:[^\s@＠\uFFFC][^@＠\uFFFC]{0,99})?)$/;

// "@Iri" before the cursor, and where it stands
export interface MentionQuery {
  from: number;
  to: number;
  text: string;
}

export function getMentionQuery({ selection }: Pick<EditorState, "selection">): MentionQuery | null {
  const { $from, empty, from } = selection;
  const link = $from.marks().some((mark) => mark.type.name === "link");
  if (!empty || !$from.parent.isTextblock || link) {
    return null;
  }

  const words = $from.parent.textBetween(0, $from.parentOffset, undefined, NO_LETTER);
  const text = TYPED_MENTION.exec(words)?.[1];
  return text === undefined ? null : { from: from - text.length - 1, to: from, text };
}

// Names that begin with the typed letters come first. An entry without a name can't be mentioned.
export function getMentionChoices(lore: LinkedLore[], searchText: string) {
  const query = cleanText(searchText).toLowerCase();
  const getPlace = ({ title }: LinkedLore) => title.toLowerCase().indexOf(query);

  return lore
    .filter((choice) => !isBlank(choice.title) && getPlace(choice) >= 0)
    .toSorted((a, b) => getPlace(a) - getPlace(b) || a.title.localeCompare(b.title))
    .slice(0, CHOICES_MAX);
}

export function insertMention(editor: Editor, { from, to }: MentionQuery, lore: LinkedLore) {
  editor.commands.command(({ tr }) => {
    // Visitors go on reading the name this page already has for a private entry
    const label = editor.extensionStorage.mention?.placedNames.get(lore.id) || lore.title;
    const attrs = { kind: "lore", id: lore.id, label };
    // One Ctrl+Z brings the typed letters back, and doesn't take the words before them too
    closeHistory(tr).replaceWith(from, to, editor.schema.nodes.mention.create(attrs, null, tr.doc.resolve(to).marks()));
    return true;
  });
}
