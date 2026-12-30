import { useContext } from "react";
import { Link } from "react-router";
import Icon from "../../../../shared/components/Icon.tsx";
import WriterText from "../../../../shared/components/WriterText.tsx";
import { isBlank } from "../../../../shared/utils/cleanText.ts";
import { getTextAttributes } from "../../../../shared/utils/writingSystem.ts";
import { HiddenFieldContext } from "../../context/HiddenFieldContext.ts";
import { getEntryTitle } from "../../utils/entryTitle.ts";
import { getCategory } from "../../utils/getCategory.ts";
import { getVisitorsNameNote } from "../../utils/linkedLore.ts";
import type { LinkedLoreById } from "../../utils/linkedLore.ts";
import { isEffectivelyPublic } from "../../utils/visibility.ts";

interface LoreLinkProps {
  loreId: string | null;
  label: string;
  linkedLore: LinkedLoreById;
  // While the entry is written, it only shows where it leads
  isStill?: boolean;
}

// A link to another entry, on a line of its own. For a reader who may not open it, only its name.
export default function LoreLink({ loreId, label, linkedLore, isStill = false }: LoreLinkProps) {
  const isOnlyMe = useContext(HiddenFieldContext);
  const lore = loreId ? linkedLore.get(loreId) : undefined;

  if (!lore) {
    return (
      <p className="lore-link-name" {...getTextAttributes(label)}>
        {isBlank(label) ? "Entry unavailable" : label}
      </p>
    );
  }

  const content = (
    <>
      <Icon name={getCategory(lore.category).icon} size={20} />
      <span>
        <strong>
          <WriterText text={getEntryTitle(lore)} />
        </strong>
        <small>
          <WriterText text={lore.project.title} />
          {!isEffectivelyPublic(lore) && " · Private"}
        </small>
      </span>
      {!isStill && <Icon name="arrowRight" size={17} className="lore-link-arrow" />}
    </>
  );
  const note = isOnlyMe ? undefined : getVisitorsNameNote(lore, label);

  return isStill ? (
    <p className="lore-link" title={note}>
      {content}
    </p>
  ) : (
    <Link to={`/lore/${lore.id}`} className="lore-link" title={note}>
      {content}
    </Link>
  );
}
