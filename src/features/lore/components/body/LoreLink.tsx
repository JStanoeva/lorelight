import { Link } from "react-router";
import Icon from "../../../../shared/components/Icon.tsx";
import WriterText from "../../../../shared/components/WriterText.tsx";
import { isBlank } from "../../../../shared/utils/cleanText.ts";
import { getTextAttributes } from "../../../../shared/utils/writingSystem.ts";
import { getEntryTitle } from "../../utils/entryTitle.ts";
import { getCategory } from "../../utils/getCategory.ts";
import { getVisitorsNameNote } from "../../utils/linkedLore.ts";
import type { LinkedLoreById } from "../../utils/linkedLore.ts";
import { isEffectivelyPublic } from "../../utils/visibility.ts";

interface LoreLinkProps {
  loreId: string | null;
  label: string;
  linkedLore: LinkedLoreById;
}

// A link to another entry, on a line of its own. For a reader who may not open it, only its name.
export default function LoreLink({ loreId, label, linkedLore }: LoreLinkProps) {
  const lore = loreId ? linkedLore.get(loreId) : undefined;

  if (!lore) {
    return (
      <p className="lore-link-name" {...getTextAttributes(label)}>
        {isBlank(label) ? "Entry unavailable" : label}
      </p>
    );
  }

  return (
    <Link to={`/lore/${lore.id}`} className="lore-link" title={getVisitorsNameNote(lore, label)}>
      <Icon name={getCategory(lore.category).icon} size={20} />
      <span>
        <strong>
          <WriterText text={getEntryTitle(lore.title)} />
        </strong>
        <small>
          <WriterText text={lore.project.title} />
          {!isEffectivelyPublic(lore) && " · Private"}
        </small>
      </span>
      <Icon name="arrowRight" size={17} className="lore-link-arrow" />
    </Link>
  );
}
