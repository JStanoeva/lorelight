import type { RefObject } from "react";
import Icon from "../../../../shared/components/Icon.tsx";
import { FIELD_KINDS } from "../../constants/fieldKinds.ts";
import { getCategory } from "../../utils/getCategory.ts";
import FieldPopover from "./FieldPopover.tsx";

interface AddFieldMenuProps {
  ref: RefObject<HTMLDivElement | null>;
  // Its buttons open it by this id
  id: string;
  anchorName: string;
  category: string;
  // The names of the details the entry already has
  usedDetails: string[];
  canAddTags: boolean;
  // `label`: the name of a suggested detail
  onAdd: (type: string, label?: string) => void;
}

// The kinds of fields, and the details that suit the entry's category
export default function AddFieldMenu({ ref, id, anchorName, category, usedDetails, canAddTags, onAdd }: AddFieldMenuProps) {
  const { label: categoryLabel, details } = getCategory(category);
  const used = new Set(usedDetails.map((name) => name.trim().toLowerCase()));
  const suggestions = details.filter((name) => !used.has(name.toLowerCase()));
  const kinds = canAddTags ? FIELD_KINDS : FIELD_KINDS.filter(({ type }) => type !== "tags");

  // Closed first, because closing gives the focus back to the button, and a new field takes it next
  function add(type: string, label?: string) {
    ref.current?.hidePopover();
    onAdd(type, label);
  }

  return (
    <FieldPopover ref={ref} id={id} anchorName={anchorName} aria-label="Add field">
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
    </FieldPopover>
  );
}
