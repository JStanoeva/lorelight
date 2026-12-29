import { useEffect, useId, useRef, useState } from "react";
import type { ChangeEvent, KeyboardEvent, SubmitEvent } from "react";
import Icon from "../../../shared/components/Icon.tsx";
import { cleanText } from "../../../shared/utils/cleanText.ts";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";
import type { LoreFolder } from "../services/folderService.ts";
import { getFolderErrorMessage, validateFolderName } from "../utils/folderValidation.ts";

interface FolderNameFormProps {
  label: string;
  initialName?: string;
  // The folders it stands next to
  siblings: LoreFolder[];
  folderId?: string | null;
  onSave: (name: string) => Promise<string | void>;
  onCancel: () => void;
  onLeave: () => void;
}

// onSave(name) may return an error message to show; on success the parent closes the form.
// onCancel: Escape or the ✕. onLeave: a click elsewhere, which has already moved the focus.
export default function FolderNameForm({
  label,
  initialName = "",
  siblings,
  folderId = null,
  onSave,
  onCancel,
  onLeave,
}: FolderNameFormProps) {
  const [name, setName] = useState(initialName);
  const [error, setError] = useState("");
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [isPending, setIsPending] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const hasPressedElsewhere = useRef(false);
  const errorId = useId();

  // Waits for the click: closing on the press already would move the row under the pointer away.
  // Both have to be outside: selecting the name may end there, and Enter clicks the save button.
  useEffect(() => {
    if (isPending) {
      return;
    }

    const isElsewhere = (event: Event) => !formRef.current?.contains(event.target as Node);

    function handlePointerDown(event: PointerEvent) {
      hasPressedElsewhere.current = isElsewhere(event);
    }

    function handleClick(event: MouseEvent) {
      if (hasPressedElsewhere.current && isElsewhere(event)) {
        onLeave();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("click", handleClick, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("click", handleClick, true);
    };
  }, [isPending, onLeave]);

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    setName(event.target.value);
    setError("");
  }

  // ?. because the form may be gone: a link was followed while the folder was saving
  function showError(message: string) {
    setError(message);
    setFailedAttempts((count) => count + 1);
    setIsPending(false);
    inputRef.current?.focus();
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isPending) {
      return;
    }

    const message = validateFolderName(name, siblings, folderId);
    if (message) {
      showError(message);
      return;
    }

    setIsPending(true);

    try {
      const saveMessage = await onSave(cleanText(name));
      if (saveMessage) {
        showError(saveMessage);
      }
    } catch (saveError) {
      showError(getFolderErrorMessage(saveError));
    }
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape" && !isPending) {
      onCancel();
    }
  }

  return (
    <div>
      <form
        ref={formRef}
        className={error ? "ws-name-form is-invalid" : "ws-name-form"}
        noValidate
        onSubmit={handleSubmit}
        onKeyDown={handleKeyDown}
      >
        <Icon name="folder" size={17} />
        <input
          ref={inputRef}
          aria-label={label}
          placeholder="Folder name"
          value={name}
          onChange={handleChange}
          readOnly={isPending}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          autoComplete="off"
          {...getTextAttributes(name)}
          // Opened by a click on "New folder" or "Rename folder", so typing can start right away
          autoFocus
        />
        {/* aria-disabled, not disabled: a disabled button would drop keyboard focus to the page */}
        <button
          type="submit"
          aria-label="Save folder"
          aria-disabled={isPending || undefined}
        >
          <Icon name="check" />
        </button>
        <button type="button" aria-label="Cancel" disabled={isPending} onClick={onCancel}>
          <Icon name="close" />
        </button>
      </form>
      {/* Always rendered, so screen readers notice when its text changes */}
      <p role="status" className="sr-only">
        {isPending ? "Saving the folder…" : ""}
      </p>
      {/* A new key per failure, so the same message is announced again */}
      {error && (
        <p key={failedAttempts} id={errorId} role="alert" className="ws-name-error">
          {error}
        </p>
      )}
    </div>
  );
}
