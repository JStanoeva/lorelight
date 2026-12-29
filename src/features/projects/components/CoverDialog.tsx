import { useState } from "react";
import type { MouseEvent, SubmitEvent } from "react";
import Dialog from "../../../shared/components/Dialog.tsx";
import DrawnPicture from "../../../shared/components/DrawnPicture.tsx";
import FormField from "../../../shared/components/FormField.tsx";
import Icon from "../../../shared/components/Icon.tsx";
import { getLinkError } from "../../../shared/utils/validators.ts";
import { GENRE_COVERS, LANDSCAPE_COVERS } from "../constants/coverArt.ts";
import type { CoverArt } from "../constants/coverArt.ts";
import { getDefaultCover } from "../utils/projectCover.ts";
import type { ProjectValues } from "../utils/projectValidation.ts";
import "../styles/cover-dialog.css";

type Cover = Pick<ProjectValues, "cover_art" | "cover_url">;

interface CoverDialogProps {
  cover: Cover;
  genre: string;
  onChoose: (cover: Cover) => void;
  onClose: () => void;
}

// One press on a drawing chooses it. A link hides the drawing, so choosing a drawing removes the link.
export default function CoverDialog({ cover, genre, onChoose, onClose }: CoverDialogProps) {
  const [link, setLink] = useState(cover.cover_url);
  const [linkError, setLinkError] = useState("");
  const drawing = cover.cover_url ? null : cover.cover_art;

  function choose(event: MouseEvent | SubmitEvent, choice: Cover) {
    onChoose(choice);
    event.currentTarget.closest("dialog")?.close();
  }

  function handleLinkSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    const error = link.trim() ? getLinkError(link.trim()) : "Enter a link to a picture.";
    if (error) {
      setLinkError(error);
      event.currentTarget.querySelector("input")?.focus();
      return;
    }

    choose(event, { ...cover, cover_url: link.trim() });
  }

  function renderDrawing({ value, label, description }: CoverArt) {
    return (
      <button
        key={value}
        type="button"
        className="cover-choice"
        aria-pressed={drawing === value}
        title={description}
        onClick={(event) => choose(event, { cover_art: value, cover_url: "" })}
      >
        <span className="cover-choice-picture">
          <DrawnPicture name={value} sizes="12rem" />
          {drawing === value && <Icon name="check" size={15} className="cover-choice-mark" />}
        </span>
        {label}
      </button>
    );
  }

  return (
    <Dialog title="Change cover" isLong isWide onClose={onClose}>
      <div className="cover-dialog-top">
        <button
          type="button"
          className="cover-choice cover-choice--genre"
          aria-pressed={drawing === ""}
          onClick={(event) => choose(event, { cover_art: "", cover_url: "" })}
        >
          <span className="cover-choice-picture">
            <DrawnPicture name={getDefaultCover(genre)} sizes="6rem" />
            {drawing === "" && <Icon name="check" size={15} className="cover-choice-mark" />}
          </span>
          <span>
            Follow genre
            <span className="cover-choice-hint">Changes with your genre</span>
          </span>
        </button>

        <form className="cover-link" noValidate onSubmit={handleLinkSubmit}>
          <FormField
            label="Use a picture link"
            type="url"
            inputMode="url"
            placeholder="https://"
            value={link}
            onChange={(event) => setLink(event.target.value)}
            error={linkError}
            autoComplete="off"
            spellCheck={false}
          />
          <button type="submit" className="btn btn-ghost">
            <Icon name="photo" />
            Use picture
          </button>
        </form>
      </div>

      <h3 className="cover-dialog-title">Genre illustrations</h3>
      <div className="cover-grid">{GENRE_COVERS.map(renderDrawing)}</div>

      <h3 className="cover-dialog-title">Original landscapes</h3>
      <div className="cover-grid cover-grid--small">{LANDSCAPE_COVERS.map(renderDrawing)}</div>
    </Dialog>
  );
}
