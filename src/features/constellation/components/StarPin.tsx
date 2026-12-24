import { PIN_STAR_PATH } from "../utils/pinLayout.ts";

// usePinPositions finds the pin by `data-pin`, so the threads start and end here
export default function StarPin({ colorClassName }: { colorClassName: string }) {
  return (
    <span className={`star-pin ${colorClassName}`} data-pin="true" aria-hidden="true">
      <svg viewBox="-12 -12 24 24" focusable="false" className="star-pin-glyph">
        <circle r="11" className="star-pin-halo" />
        <path d={PIN_STAR_PATH} className="star-pin-star" />
        <circle r="1.9" className="star-pin-core" />
      </svg>
    </span>
  );
}
