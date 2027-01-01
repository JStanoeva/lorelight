import { useState } from "react";
import type { ChangeEvent } from "react";
import { useFormErrors } from "./useFormErrors.ts";
import type { FormErrors } from "./useFormErrors.ts";

export function useForm<Values extends object>(
  initialValues: Values,
  validate: (values: Values) => FormErrors<Values>,
) {
  const [values, setValues] = useState(initialValues);
  const errors = useFormErrors(values, validate);

  function handleChange(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
    // Only checkboxes use `checked`, and those are always inputs
    const { name, type, value, checked } = event.target as HTMLInputElement;
    setValues((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
  }

  function setValue<Name extends keyof Values>(name: Name, value: Values[Name]) {
    setValues((current) => ({ ...current, [name]: value }));
  }

  return { values, handleChange, setValue, setValues, ...errors };
}
