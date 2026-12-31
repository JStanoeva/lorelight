import { Link } from "react-router";
import ConfirmDialog from "../../shared/components/ConfirmDialog.tsx";
import WriterText from "../../shared/components/WriterText.tsx";
import type { UnsavedPage } from "../../shared/utils/editDraft.ts";

interface LogoutDialogProps {
  unsavedPages: UnsavedPage[];
  onLogout: () => void;
  onClose: () => void;
}

// Rendered only while open. Somebody else may use this computer next, so nothing can stay in it.
export default function LogoutDialog({ unsavedPages, onLogout, onClose }: LogoutDialogProps) {
  return (
    <ConfirmDialog
      isOpen
      title="Log out without saving?"
      confirmLabel="Log out"
      onConfirm={onLogout}
      onCancel={onClose}
    >
      <p>Your latest changes here aren&apos;t saved yet. Logging out deletes them from this browser.</p>
      <ul className="mt-3 grid list-disc gap-1 ps-5">
        {unsavedPages.map(({ path, title }) => (
          <li key={path}>
            <Link to={path} onClick={onClose}>
              <WriterText text={title} />
            </Link>
          </li>
        ))}
      </ul>
    </ConfirmDialog>
  );
}
