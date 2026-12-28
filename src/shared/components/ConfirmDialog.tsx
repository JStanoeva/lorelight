import { useEffect, useId, useRef } from "react";
import type { KeyboardEvent, ReactNode, SyntheticEvent } from "react";
import ButtonLabel from "./ButtonLabel.tsx";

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
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  // A native <dialog> opens and closes through its own methods, so this keeps it in sync
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Escape fires the native "cancel" event; keep the dialog open while a request is running.
  function handleEscape(event: SyntheticEvent) {
    if (isPending) {
      event.preventDefault();
    }
  }

  // Escape belongs to this dialog only, not to a drawer or menu the dialog sits in
  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      event.stopPropagation();
    }
  }

  // Closing through the dialog itself lets the browser give focus back to the button that
  // opened it; the "close" event then calls onCancel.
  function handleCancelClick() {
    dialogRef.current?.close();
  }

  function handleConfirmClick() {
    if (isPending) {
      return;
    }
    onConfirm();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={handleEscape}
      onClose={onCancel}
      onKeyDown={handleKeyDown}
      className="dialog"
    >
      <h2 id={titleId} className="text-[1.75rem] wrap-anywhere">
        {title}
      </h2>
      <div id={descriptionId} className="mt-3">
        {children}
      </div>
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
    </dialog>
  );
}
