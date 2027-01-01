import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import type { Editor, EditorEvents } from "@tiptap/react";
import { isComposing } from "../../../shared/utils/isComposing.ts";
import type { LinkedLore } from "../services/loreService.ts";
import { getMentionChoices, getMentionQuery, insertMention } from "../utils/mentionQuery.ts";
import type { MentionQuery } from "../utils/mentionQuery.ts";
import { isPutBack } from "../utils/wordSteps.ts";

// The list of entries that opens while somebody types @ and a name. Moving the cursor closes it.
// `isTabFree`: in a table, Tab goes on to the next cell.
export function useMentionMenu(editor: Editor, projectLore: LinkedLore[], isTabFree: boolean) {
  const [query, setQuery] = useState<MentionQuery | null>(null);
  const [chosen, setChosen] = useState({ text: "", index: 0 });
  // The @ whose list was closed with Escape
  const closedAtRef = useRef<number | null>(null);

  const choices = useMemo(() => (query ? getMentionChoices(projectLore, query.text) : []), [query, projectLore]);
  // Each new letter begins at the top again
  const index = chosen.text === query?.text ? Math.min(chosen.index, choices.length - 1) : 0;

  useEffect(() => {
    const close = () => setQuery(null);

    function handleTransaction({ transaction }: EditorEvents["transaction"]) {
      if (!transaction.docChanged && !transaction.selectionSet) {
        return;
      }

      const next = getMentionQuery(editor.state);
      if (!next) closedAtRef.current = null;
      const isPut = ["paste", "drop"].includes(transaction.getMeta("uiEvent")) || isPutBack(transaction);
      const isTyped = transaction.docChanged && !isPut;
      setQuery(isTyped && next?.from !== closedAtRef.current ? next : null);
    }

    editor.on("transaction", handleTransaction);
    editor.on("blur", close);
    return () => {
      editor.off("transaction", handleTransaction);
      editor.off("blur", close);
    };
  }, [editor]);

  function choose(lore: LinkedLore) {
    if (query) {
      insertMention(editor, query, lore);
      editor.view.focus();
    }
  }

  // Before the text itself gets the key. What isn't for the list goes on to it.
  function handleKeyDown(event: KeyboardEvent) {
    if (!query || choices.length === 0 || isComposing(event)) {
      return;
    }

    const isPlain = !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey;
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];

    if (event.key === "Escape") {
      closedAtRef.current = query.from;
      setQuery(null);
    } else if (step && isPlain) {
      setChosen({ text: query.text, index: (index + step + choices.length) % choices.length });
    } else if (isPlain && (event.key === "Enter" || (event.key === "Tab" && !isTabFree))) {
      choose(choices[index]);
    } else {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
  }

  return { query, choices, index, choose, handleKeyDown };
}
