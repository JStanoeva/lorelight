import { Navigate, Outlet, useLocation } from "react-router";
import Loader from "../../../shared/components/Loader.tsx";
import { useAuth } from "../hooks/useAuth.ts";

const DEFAULT_TARGET = "/lore";

interface SavedLocation {
  pathname?: unknown;
  search?: unknown;
  hash?: unknown;
}

// location.state can hold anything, so only a path inside this app is used. Browsers read
// "//site.com" and "/\site.com" (even with whitespace mixed in) as another site.
function getRedirectTarget(from: SavedLocation | null | undefined) {
  const { pathname, search, hash } = from ?? {};

  const isAppPath =
    typeof pathname === "string" &&
    pathname.startsWith("/") &&
    !pathname.startsWith("//") &&
    !pathname.includes("\\") &&
    !/\s/.test(pathname);

  if (!isAppPath || pathname === "/login" || pathname === "/register") {
    return DEFAULT_TARGET;
  }

  const safeSearch = typeof search === "string" && search.startsWith("?") ? search : "";
  const safeHash = typeof hash === "string" && hash.startsWith("#") ? hash : "";

  return `${pathname}${safeSearch}${safeHash}`;
}

export default function GuestGuard() {
  const { user, isAuthLoading } = useAuth();
  const location = useLocation();

  if (isAuthLoading) {
    return <Loader />;
  }

  if (user) {
    return <Navigate to={getRedirectTarget(location.state?.from)} replace />;
  }

  return <Outlet />;
}
