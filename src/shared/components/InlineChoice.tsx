import type { ComponentProps, ReactNode } from "react";
import Icon from "./Icon.tsx";
import "../styles/inline-editing.css";

interface InlineChoiceProps extends ComponentProps<"select"> {
  label: string;
  options: { value: string; label: string }[];
  // The words to press, usually the chosen option
  children: ReactNode;
}

// A real select lies invisibly over quiet words, so keyboards and phones open the menu they know
export default function InlineChoice({ label, options, children, ...selectProps }: InlineChoiceProps) {
  return (
    <span className="inline-choice">
      <span aria-hidden="true">{children}</span>
      <Icon name="chevronDown" size={14} />
      <select aria-label={label} {...selectProps}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </span>
  );
}
