import { useState } from "react";
import type { ReactElement } from "react";
import ImagePlaceholder from "./ImagePlaceholder.tsx";

interface ImageProps {
  src: string | null;
  alt?: string;
}

// Without its own placeholder, a cover needs a seed to draw one from.
type CoverImageProps = ImageProps &
  ({ seed: string; placeholder?: undefined } | { seed?: undefined; placeholder: ReactElement });

// The parent sets the size and must be `relative overflow-hidden`.
export default function CoverImage({ src, seed, alt = "", placeholder }: CoverImageProps) {
  // Remembering which address failed gives a new address a fresh try, without an effect.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src || failedSrc === src) {
    return placeholder ?? <ImagePlaceholder seed={seed} />;
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      // Image addresses can point to any site: don't tell it which Lorelight page is open.
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(src)}
      className="absolute inset-0 size-full object-cover"
    />
  );
}
