import type { LoreVisibility } from "../utils/visibility.ts";

const BADGES = {
  public: { label: "Public", className: "bg-success/10 text-success ring-success/30" },
  private: { label: "Private", className: "bg-night-900 text-parchment-300 ring-night-500" },
  hidden: { label: "Hidden", className: "bg-night-900 text-lantern-300 ring-lantern-500/60" },
};

export default function VisibilityBadge({ visibility }: { visibility: LoreVisibility }) {
  const badge = BADGES[visibility];

  return (
    <span className={`badge shrink-0 ${badge.className}`}>
      {badge.label}
      {visibility === "hidden" && <span className="sr-only">: public, but its project is private</span>}
    </span>
  );
}
