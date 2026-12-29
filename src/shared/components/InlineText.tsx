import { useId } from "react";
import type { ChangeEvent, ComponentProps, KeyboardEvent } from "react";
import { cleanText } from "../utils/cleanText.ts";
import { isComposing } from "../utils/isComposing.ts";
import { countCharacters } from "../utils/validators.ts";
import { getTextAttributes } from "../utils/writingSystem.ts";
import "../styles/inline-editing.css";

interface InlineTextProps extends Omit<ComponentProps<"textarea">, "value"> {
  // The element and classes the page shows this text in, so it looks the same while it's written
  as?: "h1" | "div";
  label: string;
  value: string;
  // In characters. How many are used is only shown when there's little room left.
  limit: number;
  isOneLine?: boolean;
  error?: string;
}

// Text that's written right where it's read: no box, and it grows with its words
export default function InlineText({
  as: Tag = "div",
  label,
  value,
  limit,
  isOneLine = false,
  error,
  className = "",
  onChange,
  onKeyDown,
  ...fieldProps
}: InlineTextProps) {
  const id = useId();
  const countId = `${id}-count`;
  const errorId = `${id}-error`;
  const count = countCharacters(cleanText(value));
  const isCountShown = count > limit * 0.9;
  const describedBy = [error && errorId, isCountShown && countId].filter(Boolean).join(" ");

  function handleChange(event: ChangeEvent<HTMLTextAreaElement>) {
    const field = event.target;

    // Pasted text can bring line breaks along. Setting the value moves the cursor, so it's put back.
    if (isOneLine && field.value.includes("\n")) {
      const cursor = field.selectionStart;
      field.value = field.value.replaceAll("\n", " ");
      field.setSelectionRange(cursor, cursor);
    }

    onChange?.(event);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (isOneLine && event.key === "Enter" && !isComposing(event)) {
      event.preventDefault();
    }
    onKeyDown?.(event);
  }

  return (
    <>
      <Tag
        className={`inline-text ${className}`}
        data-copy={value || fieldProps.placeholder}
        {...getTextAttributes(value)}
      >
        <textarea
          rows={1}
          aria-label={label}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          value={value}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          {...fieldProps}
        />
      </Tag>
      {isCountShown && (
        <p id={countId} className="field-hint mt-2">
          {count.toLocaleString("en-US")} / {limit.toLocaleString("en-US")} characters
        </p>
      )}
      {error && (
        <p id={errorId} className="field-error mt-2">
          {error}
        </p>
      )}
    </>
  );
}
