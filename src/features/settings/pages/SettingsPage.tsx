import { useState } from "react";
import { useNavigate } from "react-router";
import PageTitle from "../../../shared/components/PageTitle.tsx";
import { forgetWriter } from "../../../shared/utils/forgetWriter.ts";
import { useAuth } from "../../auth/hooks/useAuth.ts";
import { getUsername } from "../../auth/utils/getUsername.ts";
import { useOwnProfile } from "../../profile/hooks/useOwnProfile.ts";
import { useProjects } from "../../projects/hooks/useProjects.ts";
import AccountSummary from "../components/AccountSummary.tsx";
import ChangePasswordDialog from "../components/ChangePasswordDialog.tsx";
import DeleteAccountDialog from "../components/DeleteAccountDialog.tsx";
import { describeAccount } from "../utils/describeAccount.ts";
import "../styles/settings.css";

export default function SettingsPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { profile, isLoading } = useOwnProfile();
  const { projects, isLoading: isLoadingProjects, error: projectsError } = useProjects(user?.id);
  const [openDialog, setOpenDialog] = useState<"password" | "deletion" | null>(null);
  const [isPasswordChanged, setIsPasswordChanged] = useState(false);

  // AuthGuard has already sent guests to Login
  if (!user) {
    return null;
  }

  const userId = user.id;
  const email = user.email ?? "";
  const username = profile?.username ?? getUsername(user);

  function handleChangePasswordClick() {
    setIsPasswordChanged(false);
    setOpenDialog("password");
  }

  async function handleDeleted() {
    forgetWriter(userId);
    // Home first, or AuthGuard would send them to Login. Back shouldn't lead to Settings any more.
    navigate("/", { replace: true });
    // This browser forgets its login first, so an error here changes nothing
    await logout().catch(() => {});
  }

  return (
    <div className="archive-page">
      <PageTitle title="Settings" />
      <div className="settings">
        <h1>Settings</h1>
        <AccountSummary userId={userId} username={username} profile={profile} isLoading={isLoading} />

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

        <section className="settings-row">
          <div>
            <h2>Account deletion</h2>
            <p>Deleting your account permanently removes your profile, projects and lore entries.</p>
          </div>
          <button
            type="button"
            className="btn btn-danger"
            disabled={!username}
            onClick={() => setOpenDialog("deletion")}
          >
            Delete account
          </button>
        </section>
      </div>

      {openDialog === "password" && (
        <ChangePasswordDialog
          email={email}
          onChanged={() => setIsPasswordChanged(true)}
          onClose={() => setOpenDialog(null)}
        />
      )}
      {openDialog === "deletion" && (
        <DeleteAccountDialog
          email={email}
          username={username}
          contents={describeAccount(isLoadingProjects || projectsError ? null : projects)}
          onDeleted={handleDeleted}
          onClose={() => setOpenDialog(null)}
        />
      )}
    </div>
  );
}
