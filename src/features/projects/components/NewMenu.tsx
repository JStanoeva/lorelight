import { useCallback, useRef, useState } from "react";
import type { FocusEvent, KeyboardEvent } from "react";
import { Link } from "react-router";
import Icon from "../../../shared/components/Icon.tsx";
import { useOutsideClick } from "../../../shared/hooks/useOutsideClick.ts";
import { getNewEntryPath } from "../utils/projectContents.ts";

interface NewMenuProps {
  projectId: string;
  onNewFolder: () => void;
}

export default function NewMenu({ projectId, onNewFolder }: NewMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => setIsOpen(false), []);
  useOutsideClick(anchorRef, isOpen, close);

  // Tabbing out of the menu closes it (a click elsewhere is handled by useOutsideClick)
  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
      close();
    }
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape" && isOpen) {
      // Escape closes only the menu, not the Contents drawer; the focused item goes with the
      // menu, so focus returns to the button
      event.stopPropagation();
      buttonRef.current?.focus();
      close();
    }
  }

  function handleNewFolder() {
    close();
    onNewFolder();
  }

  return (
    <div ref={anchorRef} className="ws-popover-anchor" onBlur={handleBlur} onKeyDown={handleKeyDown}>
      <button
        ref={buttonRef}
        type="button"
        className="btn btn-primary ws-new-button"
        aria-expanded={isOpen}
        aria-controls="ws-new-menu"
        onClick={() => setIsOpen(!isOpen)}
      >
        <Icon name="plus" />
        New
        <Icon name="chevronDown" size={14} className="ws-new-caret" />
      </button>

      {isOpen && (
        <ul id="ws-new-menu" className="ws-popover ws-popover-wide">
          <li>
            <Link to={getNewEntryPath(projectId)} className="ws-popover-item" onClick={close}>
              <Icon name="page" size={18} />
              <span>
                <span className="ws-popover-item-title">New lore entry</span>
                <span className="ws-popover-item-hint">A character, place, event…</span>
              </span>
            </Link>
          </li>
          <li>
            <button type="button" className="ws-popover-item" onClick={handleNewFolder}>
              <Icon name="folder" size={18} />
              <span>
                <span className="ws-popover-item-title">New folder</span>
                <span className="ws-popover-item-hint">Group related entries</span>
              </span>
            </button>
          </li>
        </ul>
      )}
    </div>
  );
}
