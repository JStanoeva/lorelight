import { useEffect, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router";
import { useAuth } from "../../features/auth/hooks/useAuth.ts";
import ErrorBoundary from "../../shared/components/ErrorBoundary.tsx";
import ScrollToTop from "../../shared/components/ScrollToTop.tsx";
import { saveEverything, stopSaving } from "../../shared/utils/autosaver.ts";
import { allowDrafts, getUnsavedPages, removeAllDrafts } from "../../shared/utils/editDraft.ts";
import type { UnsavedPage } from "../../shared/utils/editDraft.ts";
import { removeSessions } from "../../shared/utils/editSession.ts";
import { getErrorMessage } from "../../shared/utils/getErrorMessage.ts";
import Header from "./Header.tsx";
import Footer from "./Footer.tsx";
import LogoutDialog from "./LogoutDialog.tsx";

// Then Log out goes on without an answer from the server
const LAST_SAVE_MS = 3000;
// Tells the other tabs whose words they mustn't keep any longer
const LOGOUT_CHANNEL = "lorelight-logout";

export default function MainLayout() {
  const { pathname, key } = useLocation();
  const navigate = useNavigate();
  const { user, isAuthLoading, logout } = useAuth();
  const [logoutError, setLogoutError] = useState("");
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  // Log out asks first when something isn't saved. The user can also log out in another tab.
  const [question, setQuestion] = useState<{ userId: string; unsavedPages: UnsavedPage[] } | null>(null);

  // Also when the login ran out, or somebody else has logged in
  const userId = user?.id;
  useEffect(() => {
    if (isAuthLoading) {
      return;
    }

    // Maybe this tab stood on another site when somebody logged out
    removeSessions(userId);
    if (!userId) {
      return;
    }

    allowDrafts(userId);
    return () => {
      stopSaving();
      removeSessions();
    };
  }, [userId, isAuthLoading]);

  useEffect(() => {
    const channel = new BroadcastChannel(LOGOUT_CHANNEL);
    channel.onmessage = ({ data }: MessageEvent<string>) => removeAllDrafts(data);
    return () => channel.close();
  }, []);

  async function handleLogoutClick() {
    if (!user || isLoggingOut) {
      return;
    }

    setIsLoggingOut(true);
    await Promise.race([saveEverything(), new Promise((resolve) => setTimeout(resolve, LAST_SAVE_MS))]);
    setIsLoggingOut(false);

    const unsavedPages = getUnsavedPages(user.id);
    if (unsavedPages.length > 0) {
      setQuestion({ userId: user.id, unsavedPages });
    } else {
      void handleLogout();
    }
  }

  async function handleLogout() {
    if (isLoggingOut) {
      return;
    }

    setQuestion(null);
    setIsLoggingOut(true);
    setLogoutError("");

    // Home first, then clear the session, or AuthGuard would send the guest to /login.
    if (pathname !== "/") {
      navigate("/");
    }

    try {
      await logout();
      if (user) {
        removeAllDrafts(user.id);
        const channel = new BroadcastChannel(LOGOUT_CHANNEL);
        channel.postMessage(user.id);
        channel.close();
      }
    } catch (error) {
      setLogoutError(`Couldn't log out. ${getErrorMessage(error)}`);
    } finally {
      setIsLoggingOut(false);
    }
  }

  function handleDismissLogoutError() {
    setLogoutError("");
  }

  return (
    <div className="flex min-h-screen flex-col">
      <ScrollToTop ownId={userId} />
      <Header isLoggingOut={isLoggingOut} onLogout={handleLogoutClick} />

      {/* Fixed, so it never moves the page. The solid outer box sits under alert-error's tint. */}
      {logoutError && (
        <div className="fixed inset-x-4 top-(--header-height) z-30 mx-auto mt-3 max-w-xl rounded-lg bg-panel shadow-dialog">
          <div
            role="alert"
            className="alert-error flex flex-col items-start gap-3 text-sm sm:flex-row sm:items-center sm:justify-between"
          >
            <p>{logoutError}</p>
            <button
              type="button"
              onClick={handleDismissLogoutError}
              className="btn btn-ghost shrink-0"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* A page that crashes is replaced, while the header and footer keep working */}
      <ErrorBoundary resetKey={key}>
        {/* A column, so a page can stretch to fill the space above the footer */}
        <main className="flex flex-1 flex-col">
          <Outlet />
        </main>
      </ErrorBoundary>
      <Footer />
      {question && question.userId === user?.id && (
        <LogoutDialog unsavedPages={question.unsavedPages} onLogout={handleLogout} onClose={() => setQuestion(null)} />
      )}
    </div>
  );
}
