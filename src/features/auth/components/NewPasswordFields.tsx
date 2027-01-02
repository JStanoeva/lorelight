import type { ChangeEventHandler, FocusEventHandler } from "react";
import { PASSWORDS_DIFFER_MESSAGE, getMatchState, getPasswordHint } from "../utils/authValidation.ts";
import PasswordInput from "./PasswordInput.tsx";
import PasswordStars from "./PasswordStars.tsx";

const MATCH_HINTS = { "": "", match: "Passwords match.", mismatch: PASSWORDS_DIFFER_MESSAGE };
const MATCH_TONES = { "": undefined, match: "good", mismatch: "bad" } as const;

interface NewPasswordFieldsProps {
  label: string;
  repeatLabel: string;
  values: { password: string; repeatPassword: string };
  getShownError: (name: "password" | "repeatPassword") => string | undefined;
  onChange: ChangeEventHandler<HTMLInputElement>;
  onBlur: FocusEventHandler<HTMLInputElement>;
}

// A new password and its repeat, on Register and in Settings
export default function NewPasswordFields(props: NewPasswordFieldsProps) {
  const { label, repeatLabel, values, getShownError, onChange, onBlur } = props;
  const matchState = getMatchState(values.password, values.repeatPassword);

  return (
    <>
      <PasswordInput
        label={label}
        name="password"
        value={values.password}
        onChange={onChange}
        onBlur={onBlur}
        error={getShownError("password")}
        hint={getPasswordHint(values.password)}
        autoComplete="new-password"
        toggleLabel={`Show ${label.toLowerCase()}`}
      >
        <PasswordStars password={values.password} />
      </PasswordInput>

      <PasswordInput
        label={repeatLabel}
        name="repeatPassword"
        value={values.repeatPassword}
        onChange={onChange}
        onBlur={onBlur}
        error={getShownError("repeatPassword")}
        hint={MATCH_HINTS[matchState]}
        hintTone={MATCH_TONES[matchState]}
        autoComplete="new-password"
        toggleLabel={`Show ${repeatLabel.toLowerCase()}`}
      />
    </>
  );
}
