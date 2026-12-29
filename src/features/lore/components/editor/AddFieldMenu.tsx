import { useId, useRef } from "react";
import type { FocusEvent, Ref, ToggleEvent } from "react";
import Icon from "../../../../shared/components/Icon.tsx";
import { FIELD_KINDS } from "../../constants/fieldKinds.ts";
import { getCategory } from "../../utils/getCategory.ts";

interface AddFieldMenuProps {
  buttonRef: Ref<HTMLButtonElement>;
  category: string;
  // The names of the details the entry already has
  usedDetails: string[];
  hasTags: boolean;
  isLocked: boolean;
  // `label`: the name of a suggested detail
  onAdd: (type: string, label?: string) => void;
}

// The kinds of fields, and the details that suit the entry's category
export default function AddFieldMenu({
  buttonRef,
  category,
  usedDetails,
  hasTags,
  isLocked,
  onAdd,
}: AddFieldMenuProps) {
  const menuId = useId();
  const anchorName = `--menu-${menuId}`;
  const menuRef = useRef<HTMLDivElement>(null);
  const { label: categoryLabel, details } = getCategory(category);
  const used = new Set(usedDetails.map((name) => name.trim().toLowerCase()));
  const suggestions = details.filter((name) => !used.has(name.toLowerCase()));
  // An entry has its tags only once
  const kinds = hasTags ? FIELD_KINDS.filter(({ type }) => type !== "tags") : FIELD_KINDS;

  function handleToggle(event: ToggleEvent<HTMLDivElement>) {
    if (event.newState === "open") {
      event.currentTarget.querySelector("button")?.focus();
    }
  }

  // Left with Tab. Its own button closes it by itself.
  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    const menu = event.currentTarget;
    const next = event.relatedTarget;
    const isOwnButton = next instanceof HTMLButtonElement && next.popoverTargetElement === menu;
    if (next && !menu.contains(next) && !isOwnButton) {
      menu.hidePopover();
    }
  }

  // Closed first, because closing gives the focus back to the button, and a new field takes it next
  function add(type: string, label?: string) {
    menuRef.current?.hidePopover();
    onAdd(type, label);
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="lore-add"
        style={{ anchorName }}
        popoverTarget={menuId}
        disabled={isLocked}
      >
        <Icon name="plus" size={17} />
        Add field
      </button>

      <div
        ref={menuRef}
        id={menuId}
        popover="auto"
        role="group"
        aria-label="Add field"
        className="field-menu"
        style={{ positionAnchor: anchorName }}
        onToggle={handleToggle}
        onBlur={handleBlur}
      >
        <div className="field-menu-options">
          {kinds.map(({ type, label, icon }) => (
            <button key={type} type="button" onClick={() => add(type)}>
              <Icon name={icon} size={18} />
              {label}
            </button>
          ))}
        </div>

        {suggestions.length > 0 && (
          <>
            <p className="field-menu-title">Suggested for {categoryLabel}</p>
            <div className="field-menu-options">
              {suggestions.map((name) => (
                <button key={name} type="button" onClick={() => add("detail", name)}>
                  <Icon name="plus" size={15} />
                  {name}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}
