import { Link } from "react-router";
import WriterText from "../../../../shared/components/WriterText.tsx";
import { isBlank } from "../../../../shared/utils/cleanText.ts";
import { getEntryTitle } from "../../utils/entryTitle.ts";
import { getVisitorsNameNote } from "../../utils/linkedLore.ts";
import type { LinkedLoreById } from "../../utils/linkedLore.ts";

interface LoreMentionProps {
  loreId: string | null;
  label: string;
  linkedLore: LinkedLoreById;
}

// An @mention. For a reader who may not open the entry it's an ordinary word.
export default function LoreMention({ loreId, label, linkedLore }: LoreMentionProps) {
  const lore = loreId ? linkedLore.get(loreId) : undefined;

  if (!lore) {
    return <WriterText text={isBlank(label) ? "Entry unavailable" : label} />;
  }

  return (
    <Link to={`/lore/${lore.id}`} className="lore-mention" title={getVisitorsNameNote(lore, label)}>
      <WriterText text={getEntryTitle(lore.title)} />
    </Link>
  );
}
