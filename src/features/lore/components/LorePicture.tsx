import CoverImage from "../../../shared/components/CoverImage.tsx";
import DrawnPicture from "../../../shared/components/DrawnPicture.tsx";
import type { Tables } from "../../../lib/database.types.ts";
import { getCategory } from "../utils/getCategory.ts";

interface LorePictureProps {
  entry: Pick<Tables<"lore_entries">, "image_url" | "category"> & { hides_cover?: boolean };
  sizes: string;
}

// The writer's own picture, else the category's drawing, unless the cover was taken away. Without an
// alt text, because the title stands beside it. The parent must be `relative overflow-hidden`.
export default function LorePicture({ entry, sizes }: LorePictureProps) {
  return (
    <CoverImage
      src={entry.image_url}
      placeholder={entry.hides_cover ? null : <DrawnPicture name={getCategory(entry.category).picture} sizes={sizes} />}
    />
  );
}
