import { useState } from "react";
import type { MouseEvent, SubmitEvent } from "react";
import { flushSync } from "react-dom";
import Dialog from "../../../../shared/components/Dialog.tsx";
import FormField from "../../../../shared/components/FormField.tsx";
import { countCharacters, LINK_MAX } from "../../../../shared/utils/validators.ts";
import { toFullAddress } from "../../utils/linkAddress.ts";

export interface EditedLink {
  // "" for a new link
  address: string;
  // null takes the link away
  onChoose: (address: string | null) => void;
  onClosed: () => void;
}

// Where the selected words of a text lead to
export default function WebLinkDialog({ address, onChoose, onClosed }: EditedLink) {
  const [text, setText] = useState(address);
  const [error, setError] = useState("");

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const field = event.currentTarget.querySelector("input");
    const fullAddress = toFullAddress(text);

    if (!fullAddress || countCharacters(fullAddress) > LINK_MAX) {
      // The message is there before the focus is, so a screen reader reads both
      flushSync(() =>
        setError(
          fullAddress ? "The link can be at most 2,048 characters." : "Enter a web address or an email address.",
        ),
      );
      field?.blur();
      field?.focus();
      return;
    }

    onChoose(fullAddress);
    event.currentTarget.closest("dialog")?.close();
  }

  function handleClose(event: MouseEvent<HTMLButtonElement>) {
    event.currentTarget.closest("dialog")?.close();
  }

  function handleRemove(event: MouseEvent<HTMLButtonElement>) {
    onChoose(null);
    handleClose(event);
  }

  return (
    <Dialog title={address ? "Edit link" : "Add link"} onClose={onClosed}>
      <form className="mt-5 grid gap-4" noValidate onSubmit={handleSubmit}>
        <FormField
          label="Web or email address"
          inputMode="url"
          placeholder="https://"
          value={text}
          onChange={(event) => setText(event.target.value)}
          error={error}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
        />
        <div className="mt-2 flex flex-wrap justify-end gap-2">
          {address && (
            <button type="button" className="btn btn-ghost me-auto" onClick={handleRemove}>
              Remove link
            </button>
          )}
          <button type="button" className="btn btn-ghost" onClick={handleClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            {address ? "Update link" : "Add link"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
