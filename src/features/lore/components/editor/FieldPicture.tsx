import Icon from "../../../../shared/components/Icon.tsx";
import WebPicture from "../../../../shared/components/WebPicture.tsx";
import PictureCorners from "./PictureCorners.tsx";
import type { PictureSize } from "./PictureCorners.tsx";

interface FieldPictureProps {
  url: string;
  alt: string;
  // Its share of the page or its row
  width: number;
  isCentered: boolean;
  isLocked: boolean;
  onChoose: () => void;
  onResize: (size: PictureSize) => void;
}

// The picture of an image field with a button to choose it, or only the button in an empty frame
export default function FieldPicture({
  url,
  alt,
  width,
  isCentered,
  isLocked,
  onChoose,
  onResize,
}: FieldPictureProps) {
  return (
    <div className={url ? "field-picture is-filled" : "field-picture"}>
      {url && (
        <WebPicture
          src={url}
          alt={alt}
          fallback={<p className="lore-image-missing">This link doesn&apos;t open a picture.</p>}
        />
      )}
      <button
        type="button"
        className="field-picture-button"
        aria-haspopup="dialog"
        disabled={isLocked}
        onClick={onChoose}
      >
        <Icon name="photo" size={17} />
        {url ? "Replace image" : "Choose image"}
      </button>
      {url && !isLocked && <PictureCorners width={width} isCentered={isCentered} onResize={onResize} />}
    </div>
  );
}
