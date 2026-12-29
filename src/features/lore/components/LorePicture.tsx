import CoverImage from "../../../shared/components/CoverImage.tsx";
import DrawnPicture from "../../../shared/components/DrawnPicture.tsx";
import type { Tables } from "../../../lib/database.types.ts";
import { getCategory } from "../utils/getCategory.ts";

interface LorePictureProps {
  entry: Pick<Tables<"lore_entries">, "image_url" | "category">;
  sizes: string;
}

// The writer's own picture, else the drawing of the category. It has no alt text: the title next
// to it already names the entry. The parent sets the size and must be `relative overflow-hidden`.
export default function LorePicture({ entry, sizes }: LorePictureProps) {
  return (
    <CoverImage
      src={entry.image_url}
      placeholder={<DrawnPicture name={getCategory(entry.category).picture} sizes={sizes} />}
    />
  );
}
