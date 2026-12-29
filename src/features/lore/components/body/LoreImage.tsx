import WebPicture from "../../../../shared/components/WebPicture.tsx";
import { getTextAttributes } from "../../../../shared/utils/writingSystem.ts";

interface LoreImageProps {
  url: string;
  alt: string;
  caption: string;
}

export default function LoreImage({ url, alt, caption }: LoreImageProps) {
  return (
    <figure className="lore-image">
      <WebPicture
        src={url}
        alt={alt}
        fallback={<p className="lore-image-missing">{alt || "This picture can't be loaded."}</p>}
      />
      {caption && (
        <figcaption className="lore-caption" {...getTextAttributes(caption)}>
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
