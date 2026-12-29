import type { ChangeEvent } from "react";
import DrawnPicture from "../../../shared/components/DrawnPicture.tsx";
import { GENRE_COVERS, LANDSCAPE_COVERS } from "../constants/coverArt.ts";
import type { CoverArt } from "../constants/coverArt.ts";
import { getDefaultCover } from "../utils/projectCover.ts";
import "../styles/cover-picker.css";

interface CoverPickerProps {
  // "" follows the genre, null means a picture link is used instead of a drawing
  value: string | null;
  genre: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
}

export default function CoverPicker({ value, genre, onChange }: CoverPickerProps) {
  function renderCover(cover: CoverArt) {
    return (
      <label key={cover.value} className="cover-option">
        <input type="radio" name="cover_art" value={cover.value} checked={value === cover.value} onChange={onChange} />
        <span className="cover-option-label">
          {cover.label}
          <span className="sr-only">{cover.description}</span>
        </span>
        <span className="cover-option-picture">
          <DrawnPicture name={cover.value} sizes="10rem" />
        </span>
      </label>
    );
  }

  return (
    <fieldset className="cover-picker">
      <legend className="label">Cover</legend>

      <label className="cover-option cover-option--genre">
        <input type="radio" name="cover_art" value="" checked={value === ""} onChange={onChange} />
        <span className="cover-option-label">
          Follow genre
          <span className="cover-option-hint">Changes with your genre</span>
        </span>
        <span className="cover-option-picture">
          <DrawnPicture name={getDefaultCover(genre)} sizes="10rem" />
        </span>
      </label>

      <p className="cover-picker-title">Genre illustrations</p>
      <div className="cover-picker-grid">{GENRE_COVERS.map(renderCover)}</div>

      <p className="cover-picker-title">Landscapes</p>
      <div className="cover-picker-grid">{LANDSCAPE_COVERS.map(renderCover)}</div>
    </fieldset>
  );
}
