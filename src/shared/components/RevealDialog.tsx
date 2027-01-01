import ConfirmDialog from "./ConfirmDialog.tsx";

interface RevealDialogProps {
  noun: "entry" | "project";
  onConfirm: () => void;
  onCancel: () => void;
}

// Asks before Cancel shows others words from the time when only the writer could read them
export default function RevealDialog({ noun, onConfirm, onCancel }: RevealDialogProps) {
  return (
    <ConfirmDialog
      isOpen
      title="Go back to the words from before?"
      confirmLabel="Go back"
      cancelLabel="Go on writing"
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      <p>
        When you began to edit this {noun}, only you could read it. Now others can, and they would read those older
        words too.
      </p>
    </ConfirmDialog>
  );
}
