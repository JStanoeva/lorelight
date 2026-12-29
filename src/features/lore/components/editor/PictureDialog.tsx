import { useState } from "react";
import type { MouseEvent, SubmitEvent } from "react";
import { flushSync } from "react-dom";
import Dialog from "../../../../shared/components/Dialog.tsx";
import FormField from "../../../../shared/components/FormField.tsx";
import Icon from "../../../../shared/components/Icon.tsx";
import { getLinkError } from "../../../../shared/utils/validators.ts";

const DESCRIPTION_MAX = 300;

interface PictureDialogProps {
  title: string;
  url: string;
  // Missing for a cover, which stands beside the entry's title and needs none
  description?: string;
  onChoose: (url: string, description: string) => void;
  onClose: () => void;
}

export default function PictureDialog({ title, url, description, onChoose, onClose }: PictureDialogProps) {
  const [link, setLink] = useState(url);
  const [linkError, setLinkError] = useState("");
  const [words, setWords] = useState(description ?? "");

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const field = event.currentTarget.querySelector("input");

    const error = link.trim() ? getLinkError(link.trim()) : "Enter a link to a picture.";
    if (error) {
      // The message is there before the focus is, so a screen reader reads both
      flushSync(() => setLinkError(error));
      field?.blur();
      field?.focus();
      return;
    }

    onChoose(link.trim(), words.trim());
    event.currentTarget.closest("dialog")?.close();
  }

  function handleCancel(event: MouseEvent<HTMLButtonElement>) {
    event.currentTarget.closest("dialog")?.close();
  }

  return (
    <Dialog title={title} onClose={onClose}>
      <form className="mt-5 grid gap-4" noValidate onSubmit={handleSubmit}>
        <FormField
          label="Picture link"
          type="url"
          inputMode="url"
          placeholder="https://"
          value={link}
          onChange={(event) => setLink(event.target.value)}
          error={linkError}
          autoComplete="off"
          spellCheck={false}
        />
        {description !== undefined && (
          <FormField
            label="Description"
            hint="For readers who can't see the picture."
            maxLength={DESCRIPTION_MAX}
            value={words}
            onChange={(event) => setWords(event.target.value)}
            autoComplete="off"
          />
        )}
        <div className="mt-2 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={handleCancel}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            <Icon name="photo" />
            Use picture
          </button>
        </div>
      </form>
    </Dialog>
  );
}
