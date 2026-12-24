import { useState } from "react";
import type { FocusEvent, KeyboardEvent } from "react";
import { Link, NavLink } from "react-router";
import { useActiveSection } from "../../shared/hooks/useActiveSection.ts";
import { useIsBelowHeader } from "../../shared/hooks/useIsBelowHeader.ts";
import { useAuth } from "../../features/auth/hooks/useAuth.ts";
import {
  HERO_EYEBROW_ID,
  HOME_SPY_SECTION_IDS,
} from "../../features/home/constants/homeSections.ts";
import GuestNavLinks from "./GuestNavLinks.tsx";
import HomeSectionLinks from "./HomeSectionLinks.tsx";
import UserNavLinks from "./UserNavLinks.tsx";

const FROSTED_CLASSES = "border-night-700 bg-night-900/90 backdrop-blur";
// The border stays 1px wide, so the height never shifts.
const TRANSPARENT_CLASSES = "border-transparent bg-transparent";
// Below lg, an open dropdown keeps the bar frosted, so the bar and the panel read as one surface.
const MENU_OPEN_CLASSES = "max-lg:border-night-700 max-lg:bg-night-900/90 max-lg:backdrop-blur";

interface HeaderProps {
  isHome?: boolean;
  isLoggingOut?: boolean;
  onLogout: () => void;
}

export default function Header({ isHome = false, isLoggingOut = false, onLogout }: HeaderProps) {
  const { user, isAuthLoading } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const activeSectionId = useActiveSection(HOME_SPY_SECTION_IDS, isHome);
  const isHeroTextClear = useIsBelowHeader(HERO_EYEBROW_ID, isHome);

  const isTransparent = isHome && isHeroTextClear;
  const transparentClasses = isMenuOpen
    ? `${TRANSPARENT_CLASSES} ${MENU_OPEN_CLASSES}`
    : TRANSPARENT_CLASSES;
  const surfaceClasses = isTransparent ? transparentClasses : FROSTED_CLASSES;

  // Neither link set shows while the session restores, so guest links never flash on refresh
  const isLoggedIn = !isAuthLoading && user !== null;
  const isGuest = !isAuthLoading && !user;

  function toggleMenu() {
    setIsMenuOpen((isOpen) => !isOpen);
  }

  function closeMenu() {
    setIsMenuOpen(false);
  }

  function handleBrandClick() {
    closeMenu();

    // On Home the link alone wouldn't scroll; with no behavior given, the CSS decides (smooth
    // unless reduced motion is on).
    if (isHome) {
      window.scrollTo({ top: 0 });
    }
  }

  function handleLogoutClick() {
    closeMenu();
    onLogout();
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape" && isMenuOpen) {
      closeMenu();
      // The focused link disappears with the dropdown, so focus returns to the menu button
      document.getElementById("menu-button")?.focus();
    }
  }

  // Tabbing out closes the dropdown. relatedTarget is empty for clicks on things that can't take
  // focus (Safari doesn't focus clicked buttons), so those clicks never close it.
  function handleBlur(event: FocusEvent<HTMLElement>) {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
      closeMenu();
    }
  }

  return (
    <header
      onKeyDown={handleKeyDown}
      onBlur={handleBlur}
      className={`sticky top-0 z-40 h-(--header-height) border-b transition-colors duration-300 motion-reduce:transition-none ${surfaceClasses}`}
    >
      <div className="site-column relative flex h-full items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          to="/"
          onClick={handleBrandClick}
          className="flex items-center gap-2 font-display text-xl font-bold text-parchment-100 no-underline hover:text-gold-300"
        >
          <img src="/favicon.svg" alt="" className="size-9" />
          Lorelight
        </Link>

        {/* p-2.5 around the 24px icon gives a 44px touch target */}
        <button
          id="menu-button"
          type="button"
          onClick={toggleMenu}
          aria-expanded={isMenuOpen}
          aria-controls="main-menu"
          aria-label={isMenuOpen ? "Close menu" : "Open menu"}
          className="rounded-md p-2.5 text-parchment-100 hover:text-gold-300 lg:hidden"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            {isMenuOpen ? (
              <path d="M6 6l12 12M18 6L6 18" />
            ) : (
              <path d="M4 7h16M4 12h16M4 17h16" />
            )}
          </svg>
        </button>

        {/* A dropdown panel below lg, an inline row from lg up */}
        <div
          id="main-menu"
          className={`${isMenuOpen ? "flex" : "hidden"} absolute inset-x-0 top-full max-h-[calc(100svh-var(--header-height))] flex-col overflow-y-auto border-b border-night-700 bg-night-900 p-4 shadow-lg shadow-black/40 lg:static lg:flex lg:max-h-none lg:flex-row lg:items-center lg:overflow-visible lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none`}
        >
          {/* Logged-in links are longer, so the section links only fit inline from xl up */}
          {isHome && (
            <HomeSectionLinks
              activeSectionId={activeSectionId}
              onNavigate={closeMenu}
              isInlineFromXl={!isGuest}
            />
          )}

          {/* py-3 gives 44px touch targets in the dropdown */}
          <nav aria-label="Main" className="flex flex-col gap-1 lg:flex-row lg:items-center lg:gap-2">
            {/* end: /lore/create and /lore/:id/edit aren't the catalog page */}
            <NavLink to="/lore" end onClick={closeMenu} className="nav-link py-3 lg:py-2">
              Lore Catalog
            </NavLink>
            {isLoggedIn && (
              <UserNavLinks
                user={user}
                isHome={isHome}
                isLoggingOut={isLoggingOut}
                onNavigate={closeMenu}
                onLogout={handleLogoutClick}
              />
            )}
            {isGuest && <GuestNavLinks onNavigate={closeMenu} />}
          </nav>
        </div>
      </div>
    </header>
  );
}
