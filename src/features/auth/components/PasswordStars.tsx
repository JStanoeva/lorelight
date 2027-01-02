import { ICONS } from "../../../shared/constants/icons.ts";
import { getPasswordChecks } from "../utils/authValidation.ts";

// The middle of each star in the 94 × 32 drawing
const STARS = [
  { x: 7, y: 22 },
  { x: 26, y: 10 },
  { x: 47, y: 20 },
  { x: 65, y: 14 },
  { x: 87, y: 7 },
];

// A small constellation with one star for each password rule. The sentence beside it says the same.
export default function PasswordStars({ password }: { password: string }) {
  const checks = getPasswordChecks(password);

  return (
    <svg viewBox="0 0 94 32" className="auth-stars" aria-hidden="true" focusable="false">
      <polyline points={STARS.map(({ x, y }) => `${x},${y}`).join(" ")} className="auth-stars-thread" />
      {STARS.map(({ x, y }, index) => (
        <path
          key={checks[index].id}
          d={ICONS.flare.path}
          transform={`translate(${x - 6} ${y - 6}) scale(0.5)`}
          className={checks[index].isMet ? "auth-star is-lit" : "auth-star"}
        />
      ))}
    </svg>
  );
}
