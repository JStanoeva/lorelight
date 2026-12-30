import { useLayoutEffect, useRef } from "react";
import type { Editor } from "@tiptap/react";
import Icon from "../../../../shared/components/Icon.tsx";
import WriterText from "../../../../shared/components/WriterText.tsx";
import type { LinkedLore } from "../../services/loreService.ts";
import { getCategory } from "../../utils/getCategory.ts";
import type { MentionQuery } from "../../utils/mentionQuery.ts";
import { getListPlace } from "../../utils/toolbarPlace.ts";
import { isEffectivelyPublic } from "../../utils/visibility.ts";
import { followWindow, measureWindow } from "../../utils/windowView.ts";

interface MentionMenuProps {
  id: string;
  editor: Editor;
  query: MentionQuery;
  choices: LinkedLore[];
  index: number;
  isInTable: boolean;
  onChoose: (lore: LinkedLore) => void;
}

// The list closes with the first press of a double click. The second one would land on what stood under it.
function ignoreSecondPress() {
  const presses = new AbortController();

  function handlePress(event: MouseEvent) {
    if (event.detail < 2) {
      presses.abort();
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  }

  for (const name of ["mousedown", "click", "dblclick"] as const) {
    document.addEventListener(name, handlePress, { capture: true, signal: presses.signal });
  }
}

// The entries whose name fits what was typed after an @. The cursor stays in the text all the time.
export default function MentionMenu({ id, editor, query, choices, index, isInTable, onChoose }: MentionMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const chosenId = `${id}-${index}`;

  useLayoutEffect(() => {
    const menu = ref.current;
    if (!menu) {
      return;
    }

    function place(element: HTMLElement) {
      element.style.maxHeight = "";
      const { left, right, top, bottom } = editor.view.coordsAtPos(query.to);
      // Up to a whole pixel, or a short list would scroll by the rest
      const size = { width: element.offsetWidth, height: Math.ceil(element.getBoundingClientRect().height) };
      const frame = isInTable ? editor.view.dom.getBoundingClientRect() : null;
      const isScrolledAway = frame !== null && (right < frame.left || left > frame.right);
      const spot = isScrolledAway ? null : getListPlace({ left, right, top, bottom }, size, measureWindow(), isInTable);
      element.style.visibility = spot ? "" : "hidden";
      if (spot) {
        Object.assign(element.style, { left: `${spot.left}px`, top: `${spot.top}px`, maxHeight: `${spot.height}px` });
      }
    }

    menu.showPopover();
    return followWindow(() => place(menu));
  }, [editor, query, choices, isInTable]);

  // The text keeps the focus, so it says itself which entry is chosen
  useLayoutEffect(() => {
    const text = editor.view.dom;
    text.setAttribute("aria-controls", id);
    text.setAttribute("aria-activedescendant", chosenId);
    ref.current?.querySelector("[aria-selected='true']")?.scrollIntoView({ block: "nearest" });
    return () => ["aria-controls", "aria-activedescendant"].forEach((name) => text.removeAttribute(name));
  }, [editor, id, chosenId]);

  return (
    <div
      ref={ref}
      id={id}
      popover="manual"
      role="listbox"
      aria-label="Entries in this project"
      dir="ltr"
      className="mention-menu"
      onMouseDown={(event) => event.preventDefault()}
    >
      {choices.map((lore, position) => (
        <button
          key={lore.id}
          id={`${id}-${position}`}
          type="button"
          role="option"
          tabIndex={-1}
          aria-selected={position === index}
          onClick={() => {
            ignoreSecondPress();
            onChoose(lore);
          }}
        >
          <Icon name={getCategory(lore.category).icon} size={16} />
          <span>
            <WriterText text={lore.title} />
          </span>
          {!isEffectivelyPublic(lore) && (
            <>
              <Icon name="lock" size={13} />
              <span className="sr-only">, private</span>
            </>
          )}
        </button>
      ))}
    </div>
  );
}
