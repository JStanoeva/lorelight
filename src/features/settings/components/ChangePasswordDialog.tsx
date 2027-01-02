import { useEffect, useRef, useState } from "react";
import type { MouseEvent, SubmitEvent } from "react";
import { flushSync } from "react-dom";
import Dialog from "../../../shared/components/Dialog.tsx";
import SubmitButton from "../../../shared/components/SubmitButton.tsx";
import { useForm } from "../../../shared/hooks/useForm.ts";
import AuthAlert from "../../auth/components/AuthAlert.tsx";
import NewPasswordFields from "../../auth/components/NewPasswordFields.tsx";
import PasswordInput from "../../auth/components/PasswordInput.tsx";
import { authService } from "../../auth/services/authService.ts";
import {
  getAuthErrorField,
  getAuthErrorMessage,
  validatePasswordChange,
} from "../../auth/utils/authValidation.ts";

const INITIAL_VALUES = { currentPassword: "", password: "", repeatPassword: "" };

interface ChangePasswordDialogProps {
  email: string;
  onChanged: () => void;
  onClose: () => void;
}

export default function ChangePasswordDialog({ email, onChanged, onClose }: ChangePasswordDialogProps) {
  const { values, getShownError, handleChange, handleBlur, validateBeforeSubmit } = useForm(
    INITIAL_VALUES,
    validatePasswordChange,
  );
  const [isPending, setIsPending] = useState(false);
  const [serverError, setServerError] = useState("");
  const [failedAttempts, setFailedAttempts] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);

  // The browser would choose the ✕, which comes first
  useEffect(() => {
    formRef.current?.querySelector<HTMLInputElement>('[name="currentPassword"]')?.focus();
  }, []);

  // The submit button was disabled, so focus moves to the field to correct
  function showServerError(form: HTMLFormElement, error: unknown) {
    flushSync(() => {
      setServerError(getAuthErrorMessage(error));
      setFailedAttempts((count) => count + 1);
      setIsPending(false);
    });
    const field = form.elements.namedItem(getAuthErrorField(error) || "currentPassword");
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
      await authService.changePassword(values);
    } catch (error) {
      showServerError(form, error);
      return;
    }

    onChanged();
    form.closest("dialog")?.close();
  }

  function handleCancel(event: MouseEvent<HTMLButtonElement>) {
    event.currentTarget.closest("dialog")?.close();
  }

  return (
    <Dialog title="Change password" isLong isPending={isPending} onClose={onClose}>
      {/* A new key per failure re-creates the alert, so a repeated message is announced again */}
      {serverError && <AuthAlert key={failedAttempts} message={serverError} />}

      <form ref={formRef} className="auth-form" noValidate onSubmit={handleSubmit}>
        {/* Tells password managers which saved login to update */}
        <input type="email" name="email" value={email} autoComplete="username" readOnly hidden />

        <PasswordInput
          label="Current password"
          name="currentPassword"
          value={values.currentPassword}
          onChange={handleChange}
          onBlur={handleBlur}
          error={getShownError("currentPassword")}
          autoComplete="current-password"
          toggleLabel="Show current password"
        />

        <NewPasswordFields
          label="New password"
          repeatLabel="Repeat new password"
          values={values}
          getShownError={getShownError}
          onChange={handleChange}
          onBlur={handleBlur}
        />

        <div className="settings-actions">
          <button type="button" className="btn btn-ghost" onClick={handleCancel} disabled={isPending}>
            Cancel
          </button>
          <SubmitButton isPending={isPending} label="Change password" pendingLabel="Changing…" />
        </div>
      </form>
    </Dialog>
  );
}
