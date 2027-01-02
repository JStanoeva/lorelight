import { useEffect, useRef } from "react";
import { NavLink } from "react-router";
import Icon from "../../shared/components/Icon.tsx";
import { useMenu } from "../../shared/hooks/useMenu.ts";

interface PhoneMenuProps {
  links: { to: string; label: string }[];
  userId: string | undefined;
  loginState: unknown;
  isLoggingOut: boolean;
  onLogout: () => void;
}

export default function PhoneMenu({ links, userId, loginState, isLoggingOut, onLogout }: PhoneMenuProps) {
  const { isOpen, toggle, close } = useMenu();
  const dialogRef = useRef<HTMLDialogElement>(null);

  // A native <dialog> opens and closes through its own methods, so this keeps it in sync
  useEffect(() => {
    if (isOpen) {
      dialogRef.current?.showModal();
    } else {
      dialogRef.current?.close();
    }
  }, [isOpen]);

  function handleLogoutClick() {
    close();
    onLogout();
  }

  return (
    <>
      <button
        type="button"
        className="phone-menu-button phone-menu-toggle"
        aria-label="Menu"
        aria-haspopup="dialog"
        onClick={toggle}
      >
        <Icon name="menu" size={20} />
      </button>

      {/* closedby="any": a tap beside the dialog closes it */}
      <dialog
        ref={dialogRef}
        closedby="any"
        onClose={close}
        aria-labelledby="phone-menu-title"
        className="dialog"
      >
        <div className="phone-menu-head">
          <h2 id="phone-menu-title">Explore</h2>
          <button type="button" className="phone-menu-button" aria-label="Close" onClick={close}>
            <Icon name="close" size={20} />
          </button>
        </div>

        {/* onClick too: a link to the page that is already open */}
        <nav aria-label="Menu">
          <ul>
            {[{ to: "/", label: "Home" }, ...links].map((link) => (
              <li key={link.to}>
                <NavLink to={link.to} end onClick={close} className="phone-menu-item">
                  {link.label}
                </NavLink>
              </li>
            ))}

            {userId ? (
              <>
                <li>
                  <NavLink to={`/profile/${userId}`} onClick={close} className="phone-menu-item">
                    My profile
                  </NavLink>
                </li>
                <li>
                  <NavLink to="/settings" onClick={close} className="phone-menu-item">
                    Settings
                  </NavLink>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={handleLogoutClick}
                    disabled={isLoggingOut}
                    className="phone-menu-item"
                  >
                    Log out
                  </button>
                </li>
              </>
            ) : (
              <>
                <li>
                  <NavLink to="/login" state={loginState} onClick={close} className="phone-menu-item">
                    Log in
                  </NavLink>
                </li>
                <li>
                  <NavLink to="/register" state={loginState} onClick={close} className="phone-menu-item">
                    Register
                  </NavLink>
                </li>
              </>
            )}
          </ul>
        </nav>
      </dialog>
    </>
  );
}
