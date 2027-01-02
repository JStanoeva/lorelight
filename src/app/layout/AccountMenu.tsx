import { useRef } from "react";
import type { FocusEvent, KeyboardEvent } from "react";
import { NavLink } from "react-router";
import type { User } from "@supabase/supabase-js";
import { getUsername } from "../../features/auth/utils/getUsername.ts";
import ProfileAvatarImage from "../../features/profile/components/ProfileAvatarImage.tsx";
import { useOwnProfile } from "../../features/profile/hooks/useOwnProfile.ts";
import { getStarColor } from "../../features/profile/utils/getStarColor.ts";
import Icon from "../../shared/components/Icon.tsx";
import { useMenu } from "../../shared/hooks/useMenu.ts";
import { useOutsideClick } from "../../shared/hooks/useOutsideClick.ts";

interface AccountMenuProps {
  user: User;
  isLoggingOut: boolean;
  onLogout: () => void;
}

export default function AccountMenu({ user, isLoggingOut, onLogout }: AccountMenuProps) {
  const { isOpen, toggle, close } = useMenu();
  const menuRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  useOutsideClick(menuRef, isOpen, close);

  const { profile, isLoading } = useOwnProfile();
  const isPortraitReady = profile !== null || !isLoading;

  const username = getUsername(user);

  // Tabbing out of the menu closes it (a click elsewhere is handled by useOutsideClick)
  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
      close();
    }
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape" && isOpen) {
      // The focused link disappears with the menu, so focus goes back to the portrait
      buttonRef.current?.focus();
      close();
    }
  }

  // The question about unsaved words gives the focus back to the portrait
  function handleLogoutClick() {
    buttonRef.current?.focus();
    close();
    onLogout();
  }

  return (
    <div ref={menuRef} className="account-menu" onBlur={handleBlur} onKeyDown={handleKeyDown}>
      <button
        ref={buttonRef}
        type="button"
        className="account-button"
        aria-label="Account menu"
        aria-expanded={isOpen}
        aria-controls="account-menu"
        onClick={toggle}
      >
        <span className="account-portrait">
          {isPortraitReady && (
            <ProfileAvatarImage
              src={profile?.avatar_url ?? null}
              seed={user.id}
              tint={getStarColor(profile?.star_color).tint}
            />
          )}
        </span>
        <Icon name="chevronDown" size={14} className="account-chevron" />
      </button>

      {isOpen && (
        <div id="account-menu" className="account-panel">
          {username && <p className="account-username">@{username}</p>}
          <ul>
            <li>
              {/* onClick too: a link to the page that is already open */}
              <NavLink to={`/profile/${user.id}`} onClick={close} className="account-item">
                <Icon name="person" size={17} />
                My profile
              </NavLink>
            </li>
            <li>
              <NavLink to="/settings" onClick={close} className="account-item">
                <Icon name="settings" size={17} />
                Settings
              </NavLink>
            </li>
            <li>
              <button
                type="button"
                onClick={handleLogoutClick}
                disabled={isLoggingOut}
                className="account-item"
              >
                <Icon name="logout" size={17} />
                Log out
              </button>
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}
