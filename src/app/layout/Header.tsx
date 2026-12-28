import { Link, NavLink, useLocation } from "react-router";
import type { Location } from "react-router";
import { useAuth } from "../../features/auth/hooks/useAuth.ts";
import AccountMenu from "./AccountMenu.tsx";
import LorelightLettering from "./LorelightLettering.tsx";
import PhoneMenu from "./PhoneMenu.tsx";
import { GUEST_LINKS, USER_LINKS } from "./navLinks.ts";
import "./header.css";

// After logging in, GuestGuard sends people back to state.from. Between Login and Register, the
// page they first came from is passed on.
function getLoginState(location: Location) {
  if (location.pathname === "/login" || location.pathname === "/register") {
    return location.state;
  }

  return location.pathname === "/" ? undefined : { from: location };
}

interface HeaderProps {
  isLoggingOut?: boolean;
  onLogout: () => void;
}

export default function Header({ isLoggingOut = false, onLogout }: HeaderProps) {
  const { user, isAuthLoading } = useAuth();
  const location = useLocation();
  const { pathname } = location;
  const links = user ? USER_LINKS : GUEST_LINKS;

  const loginState = getLoginState(location);

  // On Home the link alone wouldn't scroll
  function handleBrandClick() {
    if (pathname === "/") {
      window.scrollTo({ top: 0 });
    }
  }

  return (
    <header className="site-header">
      <div className="site-header-bar">
        <Link to="/" onClick={handleBrandClick} aria-label="Lorelight home" className="site-brand">
          <img src="/favicon.svg" alt="" className="site-brand-mark" />
          <LorelightLettering />
        </Link>

        {/* Empty until the session is restored, so guest links never flash on a refresh */}
        <nav aria-label="Main" className="site-nav">
          {!isAuthLoading &&
            links.map((link) => (
              // end: the pages below /projects and /lore can belong to someone else
              <NavLink key={link.to} to={link.to} end className="site-nav-link" data-label={link.label}>
                {link.label}
              </NavLink>
            ))}
        </nav>

        {!isAuthLoading && (
          <div className="site-tools">
            {user && <AccountMenu user={user} isLoggingOut={isLoggingOut} onLogout={onLogout} />}

            {!user && pathname !== "/login" && (
              <Link to="/login" state={loginState} className="site-login">
                Log in
              </Link>
            )}
            {!user && pathname !== "/register" && (
              <Link to="/register" state={loginState} className="btn btn-ghost site-register">
                Register
              </Link>
            )}

            <PhoneMenu
              links={links}
              userId={user?.id}
              loginState={loginState}
              isLoggingOut={isLoggingOut}
              onLogout={onLogout}
            />
          </div>
        )}
      </div>
    </header>
  );
}
