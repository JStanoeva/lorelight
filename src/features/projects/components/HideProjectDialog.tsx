import ConfirmDialog from "../../../shared/components/ConfirmDialog.tsx";

interface HideProjectDialogProps {
  onConfirm: () => void;
  onCancel: () => void;
}

// Asks before other people lose something that wouldn't come back
export default function HideProjectDialog({ onConfirm, onCancel }: HideProjectDialogProps) {
  return (
    <ConfirmDialog
      isOpen
      title="Make this project private?"
      confirmLabel="Make private"
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      <p>
        Somebody has saved lore of this project to their Constellation. It leaves there as soon as only you can see it,
        and it won&apos;t come back when you share the project again.
      </p>
    </ConfirmDialog>
  );
}
