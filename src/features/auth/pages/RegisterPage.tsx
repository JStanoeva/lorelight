import { useState } from "react";
import type { SubmitEvent } from "react";
import { flushSync } from "react-dom";
import FormField from "../../../shared/components/FormField.tsx";
import PageTitle from "../../../shared/components/PageTitle.tsx";
import SubmitButton from "../../../shared/components/SubmitButton.tsx";
import { useForm } from "../../../shared/hooks/useForm.ts";
import AuthAlert from "../components/AuthAlert.tsx";
import AuthPanel from "../components/AuthPanel.tsx";
import AuthSwitchLink from "../components/AuthSwitchLink.tsx";
import PasswordInput from "../components/PasswordInput.tsx";
import PasswordStars from "../components/PasswordStars.tsx";
import { useAuth } from "../hooks/useAuth.ts";
import { authService } from "../services/authService.ts";
import {
  NO_SESSION_MESSAGE,
  PASSWORDS_DIFFER_MESSAGE,
  USERNAME_TAKEN_MESSAGE,
  getAuthErrorField,
  getAuthErrorMessage,
  getMatchState,
  getPasswordHint,
  validateRegister,
} from "../utils/authValidation.ts";

const INITIAL_VALUES = { username: "", email: "", password: "", repeatPassword: "" };

const PICTURE = {
  name: "abbey",
  caption: "Where the road ended, someone had drawn a door in the margin of the map.",
} as const;

const MATCH_HINTS = { "": "", match: "Passwords match.", mismatch: PASSWORDS_DIFFER_MESSAGE };
const MATCH_TONES = { "": undefined, match: "good", mismatch: "bad" } as const;

export default function RegisterPage() {
  const { register } = useAuth();
  const { values, getShownError, handleChange, handleBlur, validateBeforeSubmit } = useForm(
    INITIAL_VALUES,
    validateRegister,
  );
  const [isPending, setIsPending] = useState(false);
  const [serverError, setServerError] = useState("");
  const [failedAttempts, setFailedAttempts] = useState(0);
  const usernameError = getShownError("username");
  const matchState = getMatchState(values.password, values.repeatPassword);

  // The submit button was disabled, so focus moves to the field to correct. flushSync renders the
  // alert first, so it can be scrolled to: on this long form it's often above the screen.
  function showServerError(form: HTMLFormElement, message: string, fieldName: string) {
    flushSync(() => {
      setServerError(message);
      setFailedAttempts((count) => count + 1);
      setIsPending(false);
    });
    const field = form.elements.namedItem(fieldName);
    if (field instanceof HTMLElement) {
      field.focus({ preventScroll: true });
    }
    form.parentElement?.querySelector('[role="alert"]')?.scrollIntoView({ block: "nearest" });
  }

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
    const username = values.username.trim();

    try {
      if (await authService.isUsernameTaken(username)) {
        showServerError(form, USERNAME_TAKEN_MESSAGE, "username");
        return;
      }

      const { session } = await register({
        email: values.email.trim(),
        password: values.password,
        username,
      });

      // With a session, GuestGuard redirects. Without one (email confirmation required),
      // nothing would happen.
      if (!session) {
        showServerError(form, NO_SESSION_MESSAGE, "email");
      }
    } catch (error) {
      showServerError(form, getAuthErrorMessage(error), getAuthErrorField(error) || "username");
    }
  }

  return (
    <AuthPanel title="Create your account" picture={PICTURE} isLong>
      <PageTitle title="Register" />
      {/* A new key per failure re-creates the alert, so a repeated message is announced again */}
      {serverError && <AuthAlert key={failedAttempts} message={serverError} />}

      <form className="auth-form" noValidate onSubmit={handleSubmit}>
        {/* Not "username": password managers must save the email as the account name */}
        <FormField
          label="Username"
          name="username"
          value={values.username}
          onChange={handleChange}
          onBlur={handleBlur}
          error={usernameError}
          hint={usernameError ? undefined : "3–30 letters (A–Z) and numbers. You can't change it later."}
          autoComplete="nickname"
          autoCapitalize="none"
          spellCheck={false}
        />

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
        />

        <PasswordInput
          label="Password"
          name="password"
          value={values.password}
          onChange={handleChange}
          onBlur={handleBlur}
          error={getShownError("password")}
          hint={getPasswordHint(values.password)}
          autoComplete="new-password"
        >
          <PasswordStars password={values.password} />
        </PasswordInput>

        <PasswordInput
          label="Repeat password"
          name="repeatPassword"
          value={values.repeatPassword}
          onChange={handleChange}
          onBlur={handleBlur}
          error={getShownError("repeatPassword")}
          hint={MATCH_HINTS[matchState]}
          hintTone={MATCH_TONES[matchState]}
          autoComplete="new-password"
          toggleLabel="Show repeat password"
        />

        <SubmitButton isPending={isPending} label="Create account" pendingLabel="Creating account…" />
      </form>

      <AuthSwitchLink question="Already have an account?" to="/login" label="Log in" />
    </AuthPanel>
  );
}
