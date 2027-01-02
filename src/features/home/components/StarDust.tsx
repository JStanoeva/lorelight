import { createDice } from "../lakeside/createDice.ts";

// The corners of the two small constellations drawn around the cards
const CORNERS = [
  [69, 118], [126, 78], [196, 89], [225, 48], [274, 69],
  [454, 308], [508, 328], [582, 304], [621, 310], [683, 263],
];

// 350 specks, closer together in the middle. Every 17th is a small star.
function scatterDust() {
  const dice = createDice(75439);

  return Array.from({ length: 350 }, (_, index) => {
    const angle = dice.between(0, 2 * Math.PI);
    const distance = Math.sqrt(dice.between(0, 1));
    const x = Math.round(380 + 365 * distance * Math.cos(angle));
    const y = Math.round(190 + 176 * distance * Math.sin(angle) - 0.054 * (x - 380));
    const radius = dice.between(0.42, 1.56);
    const opacity = 0.18 + 0.7 * dice.between(0, 1) * (1 - 0.45 * distance);
    return { index, x, y, radius, opacity, isStar: index % 17 === 0 };
  });
}

const DUST = scatterDust();

export default function StarDust() {
  return (
    <svg viewBox="0 0 760 380" preserveAspectRatio="none" className="star-dust" aria-hidden="true" focusable="false">
      <defs>
        {["mist", "dusk", "cloud"].map((name) => (
          <radialGradient key={name} id={`home-${name}`}>
            <stop stopColor={`var(--${name})`} stopOpacity="0.48" />
            <stop offset="1" stopColor={`var(--${name})`} stopOpacity="0" />
          </radialGradient>
        ))}
      </defs>
      <g transform="rotate(-9 380 190)">
        <ellipse cx="372" cy="189" rx="374" ry="176" fill="url(#home-mist)" />
        <ellipse cx="509" cy="230" rx="225" ry="117" fill="url(#home-dusk)" />
        <ellipse cx="225" cy="130" rx="218" ry="111" fill="url(#home-cloud)" />
        <ellipse cx="516" cy="151" rx="224" ry="147" fill="url(#home-cloud)" opacity="0.65" />
      </g>
      <g fill="none" stroke="var(--color-gold)" opacity="0.52">
        <ellipse transform="rotate(-12 376 183)" cx="376" cy="183" rx="316" ry="102" strokeWidth="0.8" />
        <ellipse
          transform="rotate(-12 376 183)"
          cx="376"
          cy="183"
          rx="325"
          ry="108"
          strokeWidth="0.8"
          strokeDasharray="2 6"
        />
        <path d="M69 118L126 78L196 89L225 48L274 69M454 308L508 328L582 304L621 310L683 263" />
      </g>
      <g fill="var(--color-gold)">
        {CORNERS.map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="3" />
        ))}
      </g>
      <g fill="var(--star)">
        {DUST.map(({ index, x, y, radius, opacity, isStar }) =>
          isStar ? (
            <path key={index} d={`M${x} ${y - 6}q1 6 5 6-4 0-5 6-1-6-5-6 4 0 5-6`} fill="var(--color-gold)" />
          ) : (
            <circle key={index} cx={x} cy={y} r={radius.toFixed(2)} opacity={opacity.toFixed(2)} />
          ),
        )}
      </g>
    </svg>
  );
}
