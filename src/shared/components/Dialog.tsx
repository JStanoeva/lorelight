import { useEffect, useId, useRef } from "react";
import type { KeyboardEvent, ReactNode, SyntheticEvent } from "react";

interface DialogProps {
  isOpen?: boolean;
  title: ReactNode;
  // Announced together with the title
  description: ReactNode;
  // Keeps it open while a request is running
  isPending?: boolean;
  onClose: () => void;
  children: ReactNode;
}

// The browser's own <dialog>: nothing behind it can be used, Escape closes it, and closing it with
// close() gives the focus back to where it was
export default function Dialog({
  isOpen = true,
  title,
  description,
  isPending = false,
  onClose,
  children,
}: DialogProps) {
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

  // Escape fires the native "cancel" event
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

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={handleEscape}
      onClose={onClose}
      onKeyDown={handleKeyDown}
      className="dialog wrap-anywhere"
    >
      <h2 id={titleId} className="text-[1.75rem]">
        {title}
      </h2>
      <div id={descriptionId} className="mt-3">
        {description}
      </div>
      {children}
    </dialog>
  );
}
