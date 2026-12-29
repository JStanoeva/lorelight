import type { Ref } from "react";
import type { IconName } from "../../../shared/constants/icons.ts";
import Icon from "../../../shared/components/Icon.tsx";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";

interface FolderToggleProps {
  ref?: Ref<HTMLButtonElement>;
  name: string;
  icon: IconName;
  entryCount: number;
  isExpanded: boolean;
  listId: string;
  onToggle: () => void;
}

export default function FolderToggle({
  ref,
  name,
  icon,
  entryCount,
  isExpanded,
  listId,
  onToggle,
}: FolderToggleProps) {
  return (
    <button
      ref={ref}
      type="button"
      className="ws-folder"
      aria-expanded={isExpanded}
      aria-controls={listId}
      onClick={onToggle}
    >
      <Icon name="chevronRight" size={14} className="ws-chevron" />
      <Icon name={icon} size={17} />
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
