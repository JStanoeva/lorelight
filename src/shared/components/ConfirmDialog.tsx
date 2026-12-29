import type { MouseEvent, ReactNode } from "react";
import ButtonLabel from "./ButtonLabel.tsx";
import Dialog from "./Dialog.tsx";

interface ConfirmDialogProps {
  isOpen: boolean;
  title: ReactNode;
  children: ReactNode;
  error?: string;
  confirmLabel?: string;
  pendingLabel?: string;
  cancelLabel?: string;
  isPending?: boolean;
  isConfirmDisabled?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({
  isOpen,
  title,
  children,
  error,
  confirmLabel = "Delete",
  pendingLabel = "Deleting…",
  cancelLabel = "Cancel",
  isPending = false,
  isConfirmDisabled = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  // Closing through the dialog itself lets the browser give focus back to the button that
  // opened it; the "close" event then calls onCancel.
  function handleCancelClick(event: MouseEvent<HTMLButtonElement>) {
    event.currentTarget.closest("dialog")?.close();
  }

  function handleConfirmClick() {
    if (isPending) {
      return;
    }
    onConfirm();
  }

  return (
    <Dialog isOpen={isOpen} title={title} description={children} isPending={isPending} onClose={onCancel}>
      {error && (
        <p role="alert" className="alert-error mt-4 text-sm">
          {error}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-3">
        <button type="button" onClick={handleCancelClick} disabled={isPending} className="btn btn-ghost">
          {cancelLabel}
        </button>
        {/* aria-disabled while pending: a disabled button would drop focus to the page, and after
            a failure the next Tab would leave the dialog */}
        <button
          type="button"
          onClick={handleConfirmClick}
          disabled={isConfirmDisabled}
          aria-disabled={isPending || undefined}
          className="btn btn-danger"
        >
          <ButtonLabel isPending={isPending} label={confirmLabel} pendingLabel={pendingLabel} />
        </button>
      </div>
      {/* Focus stays on the button while it waits, so this tells screen readers what's happening.
          Always rendered, so a change of its text is noticed. */}
      <p role="status" className="sr-only">
        {isPending ? pendingLabel : ""}
      </p>
    </Dialog>
  );
}
