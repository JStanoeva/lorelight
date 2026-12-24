import { useId } from "react";
import type { ComponentProps, ElementType } from "react";

type FieldTag = "input" | "textarea" | "select";

// `as` decides which other props are allowed: `rows` only with a textarea, `type` only with an input.
type FormFieldProps<Tag extends FieldTag> = ComponentProps<Tag> & {
  as?: Tag;
  label: string;
  error?: string;
  hint?: string;
  describedById?: string;
};

export default function FormField<Tag extends FieldTag = "input">({
  label,
  error,
  hint,
  describedById,
  as: tag,
  className,
  children,
  ...controlProps
}: FormFieldProps<Tag>) {
  // FormFieldProps already matched the props to the tag, so inside any element type will do
  const Control = (tag ?? "input") as ElementType;
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  // The error comes first, so a screen reader reads the problem before the hint
  const describedBy = [error && errorId, hint && hintId, describedById].filter(Boolean).join(" ");

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="label">
        {label}
      </label>
      <Control
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={className ? `input ${className}` : "input"}
        {...controlProps}
      >
        {children}
      </Control>
      {hint && (
        <p id={hintId} className="field-hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}
