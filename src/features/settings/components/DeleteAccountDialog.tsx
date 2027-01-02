import { useState } from "react";
import type { MouseEvent, SubmitEvent } from "react";
import { flushSync } from "react-dom";
import Dialog from "../../../shared/components/Dialog.tsx";
import FormField from "../../../shared/components/FormField.tsx";
import SubmitButton from "../../../shared/components/SubmitButton.tsx";
import { useForm } from "../../../shared/hooks/useForm.ts";
import AuthAlert from "../../auth/components/AuthAlert.tsx";
import PasswordInput from "../../auth/components/PasswordInput.tsx";
import { authService } from "../../auth/services/authService.ts";
import { getDeletionErrorMessage, validateDeletion } from "../../auth/utils/authValidation.ts";

const INITIAL_VALUES = { confirmation: "", password: "" };

interface DeleteAccountDialogProps {
  email: string;
  username: string;
  // What goes with it, in words
  contents: string;
  onDeleted: () => void;
  onClose: () => void;
}

export default function DeleteAccountDialog(props: DeleteAccountDialogProps) {
  const { email, username, contents, onDeleted, onClose } = props;
  const { values, getShownError, handleChange, handleBlur, validateBeforeSubmit } = useForm(
    INITIAL_VALUES,
    (current) => validateDeletion(current, username),
  );
  const [isPending, setIsPending] = useState(false);
  const [serverError, setServerError] = useState("");
  const [failedAttempts, setFailedAttempts] = useState(0);
  // As it was when the dialog opened, so the question doesn't change while it's read
  const [shownContents] = useState(contents);

  // The submit button was disabled, so focus moves to the field to correct
  function showServerError(form: HTMLFormElement, error: unknown) {
    flushSync(() => {
      setServerError(getDeletionErrorMessage(error));
      setFailedAttempts((count) => count + 1);
      setIsPending(false);
    });
    const field = form.elements.namedItem("password");
    if (field instanceof HTMLElement) {
      field.focus({ preventScroll: true });
    }
    form.parentElement?.querySelector('[role="alert"]')?.scrollIntoView({ block: "nearest" });
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    // Saved now: after the await, event.currentTarget is already null
    const form = event.currentTarget;

    if (isPending || !validateBeforeSubmit(form)) {
      return;
    }

    setIsPending(true);

    try {
      await authService.deleteAccount({ email, password: values.password });
    } catch (error) {
      showServerError(form, error);
      return;
    }

    onDeleted();
  }

  function handleCancel(event: MouseEvent<HTMLButtonElement>) {
    event.currentTarget.closest("dialog")?.close();
  }

  return (
    <Dialog
      title="Delete your account?"
      description={
        <p>
          Deleting <strong>@{username}</strong> permanently removes {shownContents}. This can't be undone.
        </p>
      }
      isPending={isPending}
      onClose={onClose}
    >
      <div className="mt-5">
        {/* A new key per failure re-creates the alert, so a repeated message is announced again */}
        {serverError && <AuthAlert key={failedAttempts} message={serverError} />}

        <form className="auth-form" noValidate onSubmit={handleSubmit}>
          <FormField
            label={`Type @${username} to confirm`}
            name="confirmation"
            value={values.confirmation}
            onChange={handleChange}
            onBlur={handleBlur}
            error={getShownError("confirmation")}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
          />

          {/* Tells password managers whose password it is */}
          <input type="email" name="email" value={email} autoComplete="username" readOnly hidden />

          <PasswordInput
            label="Current password"
            name="password"
            value={values.password}
            onChange={handleChange}
            onBlur={handleBlur}
            error={getShownError("password")}
            autoComplete="current-password"
          />

          <div className="settings-actions">
            <button type="button" className="btn btn-ghost" onClick={handleCancel} disabled={isPending}>
              Cancel
            </button>
            <SubmitButton
              isPending={isPending}
              label="Delete account"
              pendingLabel="Deleting…"
              className="btn btn-danger"
            />
          </div>
        </form>
      </div>
    </Dialog>
  );
}
