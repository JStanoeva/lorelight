import type { ReactNode } from "react";
import DrawnPicture from "../../../shared/components/DrawnPicture.tsx";
import WebPicture from "../../../shared/components/WebPicture.tsx";
import type { LoreDetails } from "../services/loreService.ts";
import { getCategory } from "../utils/getCategory.ts";

interface EntryPictureProps {
  entry: Pick<LoreDetails, "image_url" | "category" | "hides_cover">;
  // The buttons on it, while the entry is written
  children?: ReactNode;
}

// The picture above an entry: the writer's own, else the painting of its category, unless the
// writer took it away. No alt text: the title under it already names the entry.
export default function EntryPicture({ entry, children }: EntryPictureProps) {
  const painting = entry.hides_cover ? null : (
    <div className="lore-banner">
      <DrawnPicture name={getCategory(entry.category).picture} sizes="(min-width: 760px) 720px, 100vw" />
    </div>
  );

  return (
    <div className="lore-picture">
      {entry.image_url ? <WebPicture src={entry.image_url} alt="" fallback={painting} /> : painting}
      {children}
    </div>
  );
}
