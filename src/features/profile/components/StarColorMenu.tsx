import { useRef } from "react";
import type { FocusEvent, KeyboardEvent } from "react";
import Icon from "../../../shared/components/Icon.tsx";
import { useMenu } from "../../../shared/hooks/useMenu.ts";
import { useOutsideClick } from "../../../shared/hooks/useOutsideClick.ts";
import { STAR_COLORS } from "../constants/starColors.ts";
import { getStarColor } from "../utils/getStarColor.ts";

interface StarColorMenuProps {
  value: string;
  disabled: boolean;
  onChoose: (value: string) => void;
}

export default function StarColorMenu({ value, disabled, onChoose }: StarColorMenuProps) {
  const { isOpen, toggle, close } = useMenu();
  const menuRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  useOutsideClick(menuRef, isOpen, close);
  const chosen = getStarColor(value);

  // The pressed swatch disappears with the menu, so the focus goes back to its button
  function closeAndReturn() {
    buttonRef.current?.focus();
    close();
  }

  // Tabbing out of the menu closes it
  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
      close();
    }
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape" && isOpen) {
      closeAndReturn();
    }
  }

  return (
    <div ref={menuRef} className="star-menu" onBlur={handleBlur} onKeyDown={handleKeyDown}>
      <button
        ref={buttonRef}
        type="button"
        className="star-menu-button"
        data-line="star_color"
        aria-label={`Star colour: ${chosen.label}`}
        aria-expanded={isOpen}
        disabled={disabled}
        onClick={toggle}
      >
        <span className="star-swatch" data-star-color={chosen.value} style={{ "--star": chosen.color }} />
        <span className="star-menu-label">Star colour</span>
        <Icon name="chevronDown" size={14} />
      </button>

      {isOpen && (
        <div role="group" aria-label="Star colour" className="star-menu-panel">
          {STAR_COLORS.map(({ value: name, label, color }) => (
            <button
              key={name}
              type="button"
              className="star-swatch"
              data-star-color={name}
              style={{ "--star": color }}
              aria-label={label}
              aria-pressed={name === chosen.value}
              title={label}
              onClick={() => {
                onChoose(name);
                closeAndReturn();
              }}
            >
              {name === chosen.value && <Icon name="check" size={18} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
