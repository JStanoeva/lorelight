import { useState } from "react";
import type { MouseEvent, SubmitEvent } from "react";
import { flushSync } from "react-dom";
import { Link } from "react-router";
import ErrorMessage from "../../../shared/components/ErrorMessage.tsx";
import FormField from "../../../shared/components/FormField.tsx";
import SubmitButton from "../../../shared/components/SubmitButton.tsx";
import { useForm } from "../../../shared/hooks/useForm.ts";
import { cleanText } from "../../../shared/utils/cleanText.ts";
import { getErrorMessage } from "../../../shared/utils/getErrorMessage.ts";
import { countCharacters } from "../../../shared/utils/validators.ts";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";
import { BIO_MAX, DISPLAY_NAME_MAX, toProfilePayload, validateProfile } from "../utils/profileValidation.ts";
import type { ProfilePayload, ProfileValues } from "../utils/profileValidation.ts";
import AvatarLinkField from "./AvatarLinkField.tsx";
import StarColorField from "./StarColorField.tsx";

interface ProfileFormProps {
  profileId: string;
  initialValues: ProfileValues;
  cancelTo: string;
  onSubmit: (payload: ProfilePayload) => Promise<string | undefined>;
}

// `onSubmit(payload)` saves and navigates away; if it returns a message, the form shows it
export default function ProfileForm({ profileId, initialValues, cancelTo, onSubmit }: ProfileFormProps) {
  const { values, getShownError, handleChange, handleBlur, setValue, validateBeforeSubmit } = useForm(
    initialValues,
    validateProfile,
  );
  const [isPending, setIsPending] = useState(false);
  const [serverError, setServerError] = useState("");
  const [failedAttempts, setFailedAttempts] = useState(0);

  // Leaving a field can show its error and push the controls below it down before mouseup, losing
  // the click. Left button only, so a middle-click on Cancel still opens a new tab.
  function handleMouseDown(event: MouseEvent) {
    if (event.button === 0) {
      event.preventDefault();
    }
  }

  // The submit button was disabled, so focus returns to the first field. flushSync renders the
  // alert first, so it can be scrolled to (focus() doesn't scroll if the field already had focus).
  function showServerError(form: HTMLFormElement, message: string) {
    // The user left the page (e.g. through a header link) while the request was running
    if (!form.isConnected) {
      return;
    }

    flushSync(() => {
      setServerError(message);
      setFailedAttempts((count) => count + 1);
      setIsPending(false);
    });
    const field = form.elements.namedItem("avatar_url");
    if (field instanceof HTMLElement) {
      field.focus({ preventScroll: true });
    }
    form.querySelector('[role="alert"]')?.scrollIntoView({ block: "nearest" });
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
      const message = await onSubmit(toProfilePayload(values));
      if (message) {
        showServerError(form, message);
      }
    } catch (error) {
      showServerError(form, getErrorMessage(error));
    }
  }

  const displayNameLength = countCharacters(cleanText(values.display_name));
  const bioLength = countCharacters(cleanText(values.bio));

  return (
    <form className="card flex flex-col gap-5" noValidate onSubmit={handleSubmit}>
      {/* A new key on every failure re-creates the alert, so it is announced again even
          when the message is the same as last time */}
      {serverError && <ErrorMessage key={failedAttempts} message={serverError} />}

      <AvatarLinkField
        seed={profileId}
        value={values.avatar_url}
        starColor={values.star_color}
        error={getShownError("avatar_url")}
        onChange={handleChange}
        onBlur={handleBlur}
        onClear={() => setValue("avatar_url", "")}
        onMouseDown={handleMouseDown}
      />

      {/* "nickname" is the autocomplete token for a screen name */}
      <FormField
        label="Display name"
        name="display_name"
        value={values.display_name}
        onChange={handleChange}
        onBlur={handleBlur}
        error={getShownError("display_name")}
        hint={`Shown on your profile and next to your lore. ${displayNameLength} / ${DISPLAY_NAME_MAX} characters.`}
        autoComplete="nickname"
        {...getTextAttributes(values.display_name)}
      />

      <FormField
        as="textarea"
        label="Bio (optional)"
        name="bio"
        rows={5}
        value={values.bio}
        onChange={handleChange}
        onBlur={handleBlur}
        error={getShownError("bio")}
        hint={`A few lines about you and your worlds. ${bioLength} / ${BIO_MAX} characters.`}
        className="resize-y"
        {...getTextAttributes(values.bio)}
      />

      <StarColorField
        value={values.star_color}
        error={getShownError("star_color")}
        onChange={handleChange}
        onMouseDown={handleMouseDown}
      />

      <div className="flex flex-wrap justify-end gap-3 border-t border-night-700 pt-5">
        {/* Leaving can't stop a running request: the page would still open the profile */}
        {isPending ? (
          <button type="button" disabled className="btn btn-ghost">
            Cancel
          </button>
        ) : (
          <Link to={cancelTo} onMouseDown={handleMouseDown} className="btn btn-ghost">
            Cancel
          </Link>
        )}
        <SubmitButton isPending={isPending} label="Save changes" pendingLabel="Saving…" />
      </div>
    </form>
  );
}
