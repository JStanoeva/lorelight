import { Link } from "react-router";
import EmptyState from "../../../shared/components/EmptyState.tsx";
import { useAuth } from "../../auth/hooks/useAuth.ts";

// After sign-up, GuestGuard sends the new user straight to project creation.
const CREATE_AFTER_SIGN_UP = { from: { pathname: "/projects/create" } };

// No button while the session is still being read, so the wrong one never flashes.
export default function EmptyCatalogNotice() {
  const { user, isAuthLoading } = useAuth();

  return (
    <EmptyState
      title="No lore has been published yet"
      text="When a writer makes an entry and its project public, it appears here for everyone to read."
    >
      {!isAuthLoading &&
        (user ? (
          <Link to="/projects" className="btn btn-primary">
            Go to your projects
          </Link>
        ) : (
          <Link to="/register" state={CREATE_AFTER_SIGN_UP} className="btn btn-primary">
            Register to start writing
          </Link>
        ))}
    </EmptyState>
  );
}
