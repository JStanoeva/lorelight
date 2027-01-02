import type { ReactNode, Ref } from "react";
import { useColorMode } from "../hooks/useColorMode.ts";
import PageTitle from "./PageTitle.tsx";
import "../styles/endpiece.css";

interface EndpieceProps {
  picture: "crossroads" | "spilled-ink";
  title: string;
  text: string;
  headingRef?: Ref<HTMLHeadingElement>;
  // The ways on
  children: ReactNode;
}

// A page with nothing to show: a picture like at the end of a chapter, a line, and the ways on.
// It belongs right inside an .archive-page.
export default function Endpiece({ picture, title, text, headingRef, children }: EndpieceProps) {
  const mode = useColorMode();

  return (
    <div className="endpiece">
      <PageTitle title={title} />
      {/* One size for every screen, because a smaller file loses the paper grain */}
      <img src={`/endpieces/${picture}-${mode}.webp`} alt="" />
      <div>
        {/* No focus ring: it's only a landing place */}
        <h1 ref={headingRef} tabIndex={-1} className="outline-hidden">
          {title}
        </h1>
        <p>{text}</p>
        <div className="endpiece-actions">{children}</div>
      </div>
    </div>
  );
}
