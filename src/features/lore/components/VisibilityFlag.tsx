import Icon from "../../../shared/components/Icon.tsx";
import type { LoreVisibility } from "../utils/visibility.ts";

const LABELS = { public: "Public", private: "Private", hidden: "Hidden" };

export default function VisibilityFlag({ visibility }: { visibility: LoreVisibility }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5">
      <Icon name={visibility === "public" ? "globe" : "lock"} size={15} />
      <span>
        {LABELS[visibility]}
        {visibility === "hidden" && <span className="sr-only">: public, but its project is private</span>}
      </span>
    </span>
  );
}
