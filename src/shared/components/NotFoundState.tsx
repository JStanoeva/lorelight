import type { Ref } from "react";
import { Link } from "react-router";
import Endpiece from "./Endpiece.tsx";

// The same words for an unknown address and for private lore, so nobody learns which one it is
export default function NotFoundState({ headingRef }: { headingRef?: Ref<HTMLHeadingElement> }) {
  return (
    <Endpiece
      picture="crossroads"
      title="Page not found"
      text="The address may be wrong, or the lore may be private."
      headingRef={headingRef}
    >
      <Link to="/" className="btn btn-primary">
        Back home
      </Link>
    </Endpiece>
  );
}
