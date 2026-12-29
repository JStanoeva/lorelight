import { useState } from "react";
import ConfirmDialog from "../../../shared/components/ConfirmDialog.tsx";
import WriterText from "../../../shared/components/WriterText.tsx";

function getText(entryCount: number, hasSubfolders: boolean) {
  if (entryCount === 0 && !hasSubfolders) {
    return "The folder is empty.";
  }

  const sentences = [];
  if (entryCount > 0) {
    sentences.push(
      entryCount === 1
        ? "The entry directly in it moves to Unfiled."
        : `The ${entryCount} entries directly in it move to Unfiled.`,
    );
  }
  if (hasSubfolders) {
    sentences.push(
      "Its subfolders move up one level with everything in them. If a name is taken there, the folder gets a number.",
    );
  }
  return [...sentences, "No lore is deleted."].join(" ");
}

interface DeleteFolderDialogProps {
  name: string;
  // The ones directly in it
  entryCount: number;
  hasSubfolders: boolean;
  // Answers with a message to show, or "" when it's done
  onDelete: () => Promise<string>;
  onCancel: () => void;
}

// Rendered only while open. It disappears together with the deleted folder.
export default function DeleteFolderDialog({
  name,
  entryCount,
  hasSubfolders,
  onDelete,
  onCancel,
}: DeleteFolderDialogProps) {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState("");

  async function handleConfirm() {
    setIsPending(true);
    setError("");
    setError(await onDelete());
    setIsPending(false);
  }

  return (
    <ConfirmDialog
      isOpen
      title={<>Delete the folder "<WriterText text={name} />"?</>}
      error={error}
      confirmLabel="Delete folder"
      isPending={isPending}
      onConfirm={handleConfirm}
      onCancel={onCancel}
    >
      {getText(entryCount, hasSubfolders)}
    </ConfirmDialog>
  );
}
