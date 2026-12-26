import { useEffect, useRef } from "react";
import { Link } from "react-router";
import PageTitle from "./PageTitle.tsx";

const TITLE = "Something went wrong";

// Replaces the page and its <main>, so it brings its own.
export default function CrashState({ onRetry }: { onRetry: () => void }) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  // The crash removed whatever had focus, so screen readers wouldn't notice the change
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <main className="page flex-1">
      <div className="flex flex-col items-center gap-4 py-16 text-center">
        <PageTitle title={TITLE} />
        {/* No focus ring: it's only a landing place, and would show on every crash */}
        <h1 ref={headingRef} tabIndex={-1} className="page-title outline-hidden">
          {TITLE}
        </h1>
        <p className="max-w-prose text-parchment-300">
          This page couldn&apos;t be shown, but your saved lore is safe.
        </p>
        <div className="mt-2 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={onRetry} className="btn btn-primary">
            Try again
          </button>
          <Link to="/" className="btn btn-ghost">
            Go to the home page
          </Link>
        </div>
      </div>
    </main>
  );
}
