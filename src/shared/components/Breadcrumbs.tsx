import { Link } from "react-router";
import { getTextAttributes } from "../utils/writingSystem.ts";
import Icon from "./Icon.tsx";
import "../styles/breadcrumbs.css";

export interface Crumb {
  label: string;
  // Missing for the page that's open
  to?: string;
  // The page can put something else in the place of the label
  slotRef?: (element: HTMLElement | null) => void;
}

export default function Breadcrumbs({ crumbs }: { crumbs: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumbs" className="min-w-0">
      <ol className="breadcrumbs">
        {crumbs.map(({ label, to, slotRef }, index) => (
          <li key={to ?? "current"}>
            {index > 0 && <Icon name="chevronRight" size={14} />}
            {slotRef && <span ref={slotRef} className="breadcrumbs-slot" />}
            {to ? (
              <Link to={to} {...getTextAttributes(label)}>
                {label}
              </Link>
            ) : (
              <span aria-current="page" {...getTextAttributes(label)}>
                {label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
