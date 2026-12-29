import type { IconName } from "../../../shared/constants/icons.ts";
import Icon from "../../../shared/components/Icon.tsx";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";

interface FolderToggleProps {
  id?: string;
  name: string;
  icon: IconName;
  entryCount: number;
  isExpanded: boolean;
  listId: string;
  onToggle: () => void;
}

export default function FolderToggle({
  id,
  name,
  icon,
  entryCount,
  isExpanded,
  listId,
  onToggle,
}: FolderToggleProps) {
  return (
    <button
      id={id}
      type="button"
      className="ws-folder"
      aria-expanded={isExpanded}
      aria-controls={listId}
      onClick={onToggle}
    >
      <Icon name="chevronRight" size={14} className="ws-chevron" />
      <span className="ws-sign">
        <Icon name="grip" size={17} className="ws-grip" />
        <Icon name={icon} size={17} />
      </span>
      <span className="ws-name" {...getTextAttributes(name)}>
        {name}
      </span>
      <span className="ws-count">
        {entryCount}
        <span className="sr-only"> {entryCount === 1 ? "entry" : "entries"}</span>
      </span>
    </button>
  );
}
