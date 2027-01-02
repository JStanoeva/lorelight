import type { ReactNode } from "react";

interface FeaturePointProps {
  // One of the small drawings in public/home
  picture: "quill" | "link" | "palette" | "key";
  title: string;
  titleId?: string;
  children: ReactNode;
}

export default function FeaturePoint({ picture, title, titleId, children }: FeaturePointProps) {
  return (
    <div className="feature-point">
      <img src={`/home/${picture}.svg`} alt="" width="64" height="64" />
      <div>
        <h2 id={titleId}>{title}</h2>
        <p>{children}</p>
      </div>
    </div>
  );
}
