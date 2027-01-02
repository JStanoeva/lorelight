import { useEffect, useRef } from "react";
import { Link } from "react-router";
import Endpiece from "./Endpiece.tsx";

// Replaces the page and its <main>, so it brings its own.
export default function CrashState({ onRetry }: { onRetry: () => void }) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  // The crash removed whatever had focus, so screen readers wouldn't notice the change
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <main className="flex flex-1 flex-col">
      <div className="archive-page">
        <Endpiece
          picture="spilled-ink"
          title="Something went wrong"
          text="We couldn't show this page. Your saved lore is safe."
          headingRef={headingRef}
        >
          <button type="button" onClick={onRetry} className="btn btn-primary">
            Try again
          </button>
          <Link to="/" className="btn btn-ghost">
            Back home
          </Link>
        </Endpiece>
      </div>
    </main>
  );
}
