import { useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { ChangeEventHandler, FocusEventHandler, MouseEvent, ReactNode } from "react";
import Icon from "../../../shared/components/Icon.tsx";
import "../styles/auth.css";

interface PasswordInputProps {
  label: string;
  name: string;
  value: string;
  onChange: ChangeEventHandler<HTMLInputElement>;
  onBlur: FocusEventHandler<HTMLInputElement>;
  error?: string;
  autoComplete: "current-password" | "new-password";
  toggleLabel?: string;
  // Help that follows the typing. An error takes its place.
  hint?: string;
  hintTone?: "good" | "bad";
  // Stands beside the hint
  children?: ReactNode;
}

export default function PasswordInput({
  label,
  name,
  value,
  onChange,
  onBlur,
  error,
  autoComplete,
  toggleLabel = "Show password",
  hint,
  hintTone,
  children,
}: PasswordInputProps) {
  const [isVisible, setIsVisible] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const id = useId();
  const messageId = `${id}-message`;
  const message = error ?? hint;

  // Keeps focus in the input on a mouse press or tap, so peeking at the password doesn't blur
  // it (showing its error and closing the phone keyboard).
  function handleToggleMouseDown(event: MouseEvent) {
    event.preventDefault();
  }

  // Changing an input's type can move its caret to the start, so the selection is put back.
  function handleToggleClick() {
    const input = inputRef.current;
    if (!input) {
      return;
    }

    const { selectionStart, selectionEnd } = input;

    // flushSync makes React change the input's type now, not after this handler
    flushSync(() => setIsVisible((wasVisible) => !wasVisible));

    if (document.activeElement !== input) {
      return;
    }

    // Measuring forces the type change to finish now; otherwise Chrome moves the caret to the
    // start a moment after it has been put back.
    input.getBoundingClientRect();
    input.setSelectionRange(selectionStart, selectionEnd);
  }

  return (
    <div className="auth-field">
      <label htmlFor={id} className="label">
        {label}
      </label>

      <div className="auth-secret">
        {/* Shown as plain text, a password must not be capitalised, corrected or spell-checked */}
        <input
          ref={inputRef}
          id={id}
          name={name}
          type={isVisible ? "text" : "password"}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          className="input"
        />

        {/* The name never changes; aria-pressed says whether the password is shown */}
        <button
          type="button"
          aria-label={toggleLabel}
          aria-pressed={isVisible}
          aria-controls={id}
          onMouseDown={handleToggleMouseDown}
          onClick={handleToggleClick}
          className="auth-secret-toggle"
        >
          <Icon name={isVisible ? "eyeOff" : "eye"} size={19} />
        </button>
      </div>

      <div className="auth-help">
        {children}
        {/* Rendered while still empty: a screen reader only announces changes in a region it knows */}
        <p
          id={messageId}
          aria-live={hint === undefined ? undefined : "polite"}
          className={error ? "field-error" : "field-hint"}
          data-tone={error ? undefined : hintTone}
        >
          {message}
        </p>
      </div>
    </div>
  );
}
