import { useState } from "react";
import ConfirmDialog from "../../../shared/components/ConfirmDialog.tsx";
import WriterText from "../../../shared/components/WriterText.tsx";
import { getErrorMessage } from "../../../shared/utils/getErrorMessage.ts";
import { loreService } from "../services/loreService.ts";
import type { LoreDetails } from "../services/loreService.ts";

interface DeleteLoreDialogProps {
  entry: Pick<LoreDetails, "id" | "title">;
  onCancel: () => void;
  onDeleted: () => void;
}

// Rendered only while open, so isOpen is always true.
export default function DeleteLoreDialog({ entry, onCancel, onDeleted }: DeleteLoreDialogProps) {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState("");

  async function handleConfirm() {
    setIsPending(true);
    setError("");

    try {
      const deleted = await loreService.deleteLore(entry.id);

      if (!deleted) {
        setError("This entry no longer exists.");
        setIsPending(false);
        return;
      }

      onDeleted();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
      setIsPending(false);
    }
  }

  return (
    <ConfirmDialog
      isOpen
      title={<>Delete "<WriterText text={entry.title} />"?</>}
      error={error}
      confirmLabel="Delete entry"
      isPending={isPending}
      onConfirm={handleConfirm}
      onCancel={onCancel}
    >
      <p>Its appreciations and Constellation saves are removed too. Deleting it can&apos;t be undone.</p>
    </ConfirmDialog>
  );
}
