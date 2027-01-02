import { useState } from "react";
import PageTitle from "../../../shared/components/PageTitle.tsx";
import { useAuth } from "../../auth/hooks/useAuth.ts";
import AccountSummary from "../components/AccountSummary.tsx";
import ChangePasswordDialog from "../components/ChangePasswordDialog.tsx";
import "../styles/settings.css";

export default function SettingsPage() {
  const { user } = useAuth();
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [isPasswordChanged, setIsPasswordChanged] = useState(false);

  // AuthGuard has already sent guests to Login
  if (!user) {
    return null;
  }

  function handleChangePasswordClick() {
    setIsPasswordChanged(false);
    setIsChangingPassword(true);
  }

  return (
    <div className="archive-page">
      <PageTitle title="Settings" />
      <div className="settings">
        <h1>Settings</h1>
        <AccountSummary user={user} />

        <section className="settings-row">
          <div>
            <h2>Sign-in</h2>
            <p role="status" data-tone={isPasswordChanged ? "good" : undefined}>
              {isPasswordChanged
                ? "Your password is changed. Other devices have to log in again."
                : "You'll need your current password."}
            </p>
          </div>
          <button type="button" className="btn btn-ghost" onClick={handleChangePasswordClick}>
            Change password
          </button>
        </section>
      </div>

      {isChangingPassword && (
        <ChangePasswordDialog
          email={user.email ?? ""}
          onChanged={() => setIsPasswordChanged(true)}
          onClose={() => setIsChangingPassword(false)}
        />
      )}
    </div>
  );
}
