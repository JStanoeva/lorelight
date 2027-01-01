import type { ComponentProps, KeyboardEvent, ReactNode } from "react";
import Icon from "./Icon.tsx";
import "../styles/inline-editing.css";

interface InlineChoiceProps extends ComponentProps<"select"> {
  label: string;
  options: { value: string; label: string }[];
  // The words to press, usually the chosen option
  children: ReactNode;
  // Another choice is still being saved. Not disabled: that would drop the keyboard's focus.
  isWaiting?: boolean;
}

// A real select lies invisibly over quiet words, so keyboards and phones open the menu they know
export default function InlineChoice({ label, options, children, isWaiting, ...selectProps }: InlineChoiceProps) {
  function handleKeyDown(event: KeyboardEvent<HTMLSelectElement>) {
    if (isWaiting && event.key !== "Tab") event.preventDefault();
  }

  return (
    <span className={`inline-choice ${isWaiting ? "is-waiting" : ""}`}>
      <span aria-hidden="true">{children}</span>
      <Icon name="chevronDown" size={14} />
      <select aria-label={label} aria-disabled={isWaiting || undefined} onKeyDown={handleKeyDown} {...selectProps}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </span>
  );
}
