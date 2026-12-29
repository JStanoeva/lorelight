import { useId, useRef, useState } from "react";
import type { ToggleEvent } from "react";
import { Link } from "react-router";
import type { IconName } from "../constants/icons.ts";
import Icon from "./Icon.tsx";
import "../styles/actions-menu.css";

export interface MenuAction {
  label: string;
  icon: IconName;
  // One of the two: a page to open, or something to do
  to?: string;
  onSelect?: () => void;
  isDanger?: boolean;
}

interface ActionsMenuProps {
  label: string;
  actions: MenuAction[];
}

// A "⋯" button with a menu. `popover` is the browser's own: it lies above everything, and Escape
// or a click elsewhere closes it.
export default function ActionsMenu({ label, actions }: ActionsMenuProps) {
  const menuId = useId();
  const anchorName = `--menu-${menuId}`;
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);
  // The items exist only while it's open, because a project can show hundreds of these menus
  const [isOpen, setIsOpen] = useState(false);

  function handleBeforeToggle(event: ToggleEvent) {
    if (event.newState === "open") {
      setIsOpen(true);
    }
  }

  // Only after it has closed: until then the browser gives the focus back from the items
  function handleToggle(event: ToggleEvent) {
    setIsOpen(event.newState === "open");
  }

  // Focus goes back to the button first: a dialog that opens next returns it there
  function select(onSelect?: () => void) {
    menuRef.current?.hidePopover();
    buttonRef.current?.focus();
    onSelect?.();
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="actions-button"
        style={{ anchorName }}
        popoverTarget={menuId}
        aria-label={label}
        title={label}
      >
        <Icon name="more" size={18} />
      </button>

      <ul
        ref={menuRef}
        id={menuId}
        popover="auto"
        className="actions-menu"
        style={{ positionAnchor: anchorName }}
        onBeforeToggle={handleBeforeToggle}
        onToggle={handleToggle}
      >
        {isOpen && actions.map(({ label: actionLabel, icon, to, onSelect, isDanger }) => (
          <li key={actionLabel} className={isDanger ? "is-danger" : undefined}>
            {to ? (
              <Link to={to} className="actions-item">
                <Icon name={icon} />
                {actionLabel}
              </Link>
            ) : (
              <button type="button" className="actions-item" onClick={() => select(onSelect)}>
                <Icon name={icon} />
                {actionLabel}
              </button>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
