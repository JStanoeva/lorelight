import ConfirmDialog from "../../../../shared/components/ConfirmDialog.tsx";

interface HideDialogProps {
  // Into a private project. Otherwise the entry itself turns private.
  isMoving: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

// Asks before other people lose something that wouldn't come back
export default function HideDialog({ isMoving, onConfirm, onCancel }: HideDialogProps) {
  return (
    <ConfirmDialog
      isOpen
      title={isMoving ? "Move to a private project?" : "Make this entry private?"}
      confirmLabel={isMoving ? "Move entry" : "Make private"}
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      <p>
        Somebody has saved this entry to their Constellation. It leaves there as soon as only you can see it, and it
        won&apos;t come back when you share it again.
      </p>
    </ConfirmDialog>
  );
}
