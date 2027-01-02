import { useId, useMemo } from "react";
import { STAR_TILE, createStarTile } from "../utils/starTile.ts";

export default function BoardStars({ seed }: { seed: string }) {
  // React 19's ids (like _r_0_) can go straight into url(#…)
  const patternId = `board-stars${useId()}`;
  // The board re-renders on every hover; the stars are drawn once
  const tile = useMemo(() => createStarTile(seed), [seed]);

  return (
    <svg className="board-stars" aria-hidden="true" focusable="false">
      <defs>
        <pattern
          id={patternId}
          patternUnits="userSpaceOnUse"
          width={STAR_TILE.width}
          height={STAR_TILE.height}
          fill="currentColor"
        >
          {tile.dust.map(({ x, y, r, opacity }, index) => (
            <circle key={index} cx={x} cy={y} r={r} opacity={opacity} />
          ))}
          {tile.stars.map((path) => (
            <path key={path} d={path} />
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}
