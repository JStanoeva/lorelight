import type { KeyboardEvent, ReactNode } from "react";
import ActionsMenu from "../../../shared/components/ActionsMenu.tsx";
import type { MenuAction } from "../../../shared/components/ActionsMenu.tsx";
import type { IconName } from "../../../shared/constants/icons.ts";
import type { ProjectDragging } from "../hooks/useProjectDragging.ts";
import type { ProjectEditing } from "../hooks/useProjectEditing.ts";
import type { DragItem, DropTarget } from "../utils/dropTarget.ts";
import DraggableRow from "./DraggableRow.tsx";
import NameForm from "./NameForm.tsx";

interface SidebarRowProps {
  id: string;
  // How the menu and the name field call it, like "the folder People"
  label: string;
  name: string;
  icon: IconName;
  className?: string;
  isOwner: boolean;
  actions: MenuAction[];
  editing: ProjectEditing;
  // What it is when it's dragged, and what it is to something dragged over it
  dragging?: ProjectDragging;
  item?: DragItem;
  target?: DropTarget;
  onWait?: () => void;
  validate: (name: string) => string;
  onRename: (name: string) => Promise<string>;
  children: ReactNode;
}

// The project, a folder or an entry: its own link or button, and for the owner a "⋯" menu.
// "Rename" or F2 turns the row into a field.
export default function SidebarRow({
  id,
  label,
  name,
  icon,
  className = "",
  isOwner,
  actions,
  editing,
  dragging,
  item,
  target,
  onWait,
  validate,
  onRename,
  children,
}: SidebarRowProps) {
  const { openForm, waitingId } = editing;

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "F2" && isOwner) {
      event.preventDefault();
      editing.openRename(id);
    }
  }

  if (isOwner && openForm?.type === "rename" && openForm.id === id) {
    return (
      <NameForm
        label={`New name for ${label}`}
        icon={icon}
        initialName={name}
        validate={validate}
        onSave={onRename}
        onCancel={editing.cancelForm}
        onLeave={editing.closeForm}
      />
    );
  }

  const isWaiting = waitingId === id;

  return (
    <DraggableRow
      className={`ws-row ${className} ${isWaiting ? "is-waiting" : ""}`}
      dragging={dragging}
      item={item}
      target={target}
      onWait={onWait}
      aria-busy={isWaiting || undefined}
      onKeyDown={handleKeyDown}
    >
      {children}
      {isOwner && <ActionsMenu label={`Actions for ${label}`} actions={actions} />}
    </DraggableRow>
  );
}
