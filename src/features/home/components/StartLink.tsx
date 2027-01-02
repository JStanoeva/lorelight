import { Link } from "react-router";
import Icon from "../../../shared/components/Icon.tsx";

// After sign-up, GuestGuard sends the new user on to Projects, with the focus on New project
const PROJECTS_AFTER_SIGN_UP = { from: { pathname: "/projects/create" } };

export default function StartLink({ isLoggedIn }: { isLoggedIn: boolean }) {
  if (isLoggedIn) {
    return (
      <Link to="/projects" className="btn btn-primary">
        <Icon name="book" size={20} />
        My projects
      </Link>
    );
  }

  return (
    <Link to="/register" state={PROJECTS_AFTER_SIGN_UP} className="btn btn-primary">
      <svg
        viewBox="0 0 24 24"
        width="21"
        height="21"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M3 21L15 9M6 17c0-6 2-10 7-12l8-3-1.6 7.3L15 12h3c-1.7 3.6-5.3 6-12 5z" />
      </svg>
      Start writing
    </Link>
  );
}
