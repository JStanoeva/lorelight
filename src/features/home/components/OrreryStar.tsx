import type { KeyboardEvent, Ref } from "react";
import StarGlyph from "../../../shared/components/StarGlyph.tsx";
import type { LoreCategory } from "../../lore/constants/categories.ts";
import type { StarPosition } from "../utils/constellationLayout.ts";

interface OrreryStarProps {
  ref: Ref<HTMLButtonElement>;
  category: LoreCategory;
  star: StarPosition;
  index: number;
  isSelected: boolean;
  isTabStop: boolean;
  lensId: string;
  lensDescriptionId: string;
  onChoose: (index: number) => void;
  onKeyDown: (event: KeyboardEvent, index: number) => void;
  onFocus: (index: number) => void;
}

// orrery.css places it on the ring from --angle plus --turn (how far the wheel has turned).
// The twinkle timing comes from the index alone, so it is the same on every render.
export default function OrreryStar({
  ref,
  category,
  star,
  index,
  isSelected,
  isTabStop,
  lensId,
  lensDescriptionId,
  onChoose,
  onKeyDown,
  onFocus,
}: OrreryStarProps) {
  return (
    <button
      ref={ref}
      type="button"
      className={`orrery-star ${category.starClassName}`}
      style={{
        "--angle": `${star.angle}deg`,
        "--ring": star.radius,
        "--twinkle-delay": `${-((index * 1.7) % 5).toFixed(2)}s`,
        "--twinkle-duration": `${(3.2 + (index % 4) * 0.7).toFixed(1)}s`,
      }}
      aria-expanded={isSelected}
      aria-controls={lensId}
      aria-describedby={isSelected ? lensDescriptionId : undefined}
      tabIndex={isTabStop ? 0 : -1}
      onClick={() => onChoose(index)}
      onKeyDown={(event) => onKeyDown(event, index)}
      onFocus={() => onFocus(index)}
    >
      <span className="orrery-star-halo" aria-hidden="true" />
      <span className="orrery-star-flare" aria-hidden="true" />
      <StarGlyph className="orrery-star-glyph" />
      <span className="orrery-star-label">{category.label}</span>
    </button>
  );
}
