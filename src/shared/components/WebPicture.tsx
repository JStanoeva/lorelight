import { useState } from "react";
import type { ReactNode } from "react";
import "../styles/web-picture.css";

interface WebPictureProps {
  src: string;
  alt: string;
  // Shown instead when it can't be loaded
  fallback: ReactNode;
}

// A picture from an address, whole and in its own shape. CoverImage cuts one to fill a frame.
export default function WebPicture({ src, alt, fallback }: WebPictureProps) {
  // The address it's true for, so a new address starts afresh, without an effect
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (failedSrc === src) {
    return fallback;
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      // Image addresses can point to any site: don't tell it which Lorelight page is open.
      referrerPolicy="no-referrer"
      onLoad={() => setLoadedSrc(src)}
      onError={() => setFailedSrc(src)}
      data-loading={loadedSrc !== src || undefined}
      className="web-picture"
    />
  );
}
