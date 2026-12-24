import { useState } from "react";
import type { SubmitEvent } from "react";
import FormField from "../../../shared/components/FormField.tsx";
import PageTitle from "../../../shared/components/PageTitle.tsx";
import SubmitButton from "../../../shared/components/SubmitButton.tsx";
import { useForm } from "../../../shared/hooks/useForm.ts";
import AuthAlert from "../components/AuthAlert.tsx";
import AuthPanel from "../components/AuthPanel.tsx";
import AuthSwitchLink from "../components/AuthSwitchLink.tsx";
import PasswordInput from "../components/PasswordInput.tsx";
import { useAuth } from "../hooks/useAuth.ts";
import { getAuthErrorField, getAuthErrorMessage, validateLogin } from "../utils/authValidation.ts";

const INITIAL_VALUES = { email: "", password: "" };

export default function LoginPage() {
  const { login } = useAuth();
  const { values, getShownError, handleChange, handleBlur, validateBeforeSubmit } = useForm(
    INITIAL_VALUES,
    validateLogin,
  );
  const [isPending, setIsPending] = useState(false);
  const [serverError, setServerError] = useState("");
  const [failedAttempts, setFailedAttempts] = useState(0);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    // Saved now: after the await, event.currentTarget is already null
    const form = event.currentTarget;

    // An old server error stays until the new answer arrives: removing it now would move the
    // form up under the mouse, and a double-click could land on the link below the button
    if (isPending || !validateBeforeSubmit(form)) {
      return;
    }

    setIsPending(true);

    try {
      await login({ email: values.email.trim(), password: values.password });
      // On success, GuestGuard sees the user and redirects
    } catch (error) {
      setServerError(getAuthErrorMessage(error));
      setFailedAttempts((count) => count + 1);
      setIsPending(false);
      // The submit button was disabled, so focus moves to the field to correct
      const fieldName = getAuthErrorField(error) === "email" ? "email" : "password";
      const field = form.elements.namedItem(fieldName);
      if (field instanceof HTMLElement) {
        field.focus();
      }
    }
  }

  return (
    <AuthPanel title="Welcome back" subtitle="Log in to continue to your worlds.">
      <PageTitle title="Log in" />
      {/* A new key per failure re-creates the alert, so a repeated message is announced again */}
      {serverError && <AuthAlert key={failedAttempts} message={serverError} />}

      <form className="auth-form" noValidate onSubmit={handleSubmit}>
        {/* "username" tells password managers that the email is the account name */}
        <FormField
          label="Email"
          name="email"
          type="email"
          value={values.email}
          onChange={handleChange}
          onBlur={handleBlur}
          error={getShownError("email")}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          className="auth-input"
        />

        <PasswordInput
          label="Password"
          name="password"
          value={values.password}
          onChange={handleChange}
          onBlur={handleBlur}
          error={getShownError("password")}
          autoComplete="current-password"
        />

        <SubmitButton
          isPending={isPending}
          label="Log in"
          pendingLabel="Logging in…"
          className="btn btn-primary btn-lg auth-submit"
        />
      </form>

      <AuthSwitchLink question="New to Lorelight?" to="/register" label="Create an account" />
    </AuthPanel>
  );
}
