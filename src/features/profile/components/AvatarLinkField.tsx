import { useId, useState } from "react";
import type { ChangeEvent, FocusEventHandler, MouseEvent, MouseEventHandler } from "react";
import FormField from "../../../shared/components/FormField.tsx";
import { useDebouncedValue } from "../../../shared/hooks/useDebouncedValue.ts";
import { useImageCheck } from "../../../shared/hooks/useImageCheck.ts";
import { getLinkError } from "../../../shared/utils/validators.ts";
import { getStarColor } from "../utils/getStarColor.ts";
import ProfileAvatar from "./ProfileAvatar.tsx";
import ProfileAvatarImage from "./ProfileAvatarImage.tsx";

const FAILED_TEXT = "This link doesn't open a picture, so your profile would show your nebula instead.";

interface AvatarLinkFieldProps {
  seed: string;
  value: string;
  starColor: string;
  error?: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onBlur: FocusEventHandler<HTMLInputElement>;
  onClear: () => void;
  onMouseDown: MouseEventHandler;
}

// The link is checked once typing pauses; until then the portrait stays empty, so the nebula
// never flashes before a picture
export default function AvatarLinkField({
  seed,
  value,
  starColor,
  error,
  onChange,
  onBlur,
  onClear,
  onMouseDown,
}: AvatarLinkFieldProps) {
  // The saved link is checked silently on load (a broken one still gets its warning)
  const [isEdited, setIsEdited] = useState(false);
  // Links the status line to the field, so its warning is read again whenever the field gets focus
  const statusId = useId();
  const link = value.trim();
  const debouncedLink = useDebouncedValue(link, 500);
  const checkStatus = useImageCheck(getLinkError(debouncedLink) ? null : debouncedLink);
  const color = getStarColor(starColor);

  // "none" (no valid link), "waiting" (typing hasn't paused, so the last check was for the previous
  // link), "checking", "loaded" or "failed"
  let status: typeof checkStatus | "waiting" = checkStatus;
  if (!link || getLinkError(link)) {
    status = "none";
  } else if (debouncedLink !== link) {
    status = "waiting";
  }
  const isSettled = status !== "waiting" && status !== "checking";

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    setIsEdited(true);
    onChange(event);
  }

  // The button disappears with the link, so focus goes to the field first
  function handleClear(event: MouseEvent<HTMLButtonElement>) {
    const field = event.currentTarget.form?.elements.namedItem("avatar_url");
    if (field instanceof HTMLElement) {
      field.focus();
    }
    setIsEdited(true);
    onClear();
  }

  let statusText = "";
  let statusClass = "edit-avatar-status";
  if (status === "failed") {
    statusText = FAILED_TEXT;
    statusClass = "edit-avatar-status edit-avatar-status-warning";
  } else if (status === "checking" && isEdited) {
    statusText = "Checking the link…";
    statusClass = "edit-avatar-status edit-avatar-status-checking";
  }

  return (
    <div className="edit-avatar" style={{ "--star": color.hex }}>
      <div className="edit-avatar-preview">
        <ProfileAvatar seed={seed} size="small">
          {isSettled && (
            <ProfileAvatarImage src={status === "loaded" ? link : null} seed={seed} colorHex={color.hex} />
          )}
        </ProfileAvatar>

        <div className="edit-avatar-clear">
          {link !== "" && (
            <button type="button" onMouseDown={onMouseDown} onClick={handleClear} className="btn btn-ghost">
              Use my nebula
            </button>
          )}
        </div>
      </div>

      <div className="edit-avatar-field">
        {/* "photo" is the autocomplete token for a link to the user's picture */}
        <FormField
          label="Avatar link (optional)"
          name="avatar_url"
          type="url"
          inputMode="url"
          value={value}
          onChange={handleChange}
          onBlur={onBlur}
          error={error}
          hint="A link to a picture, starting with https://. Without one, your profile shows a generated nebula."
          describedById={statusId}
          autoComplete="photo"
          spellCheck={false}
        />

        {/* A warning, not an error: a broken link can still be saved. While the field shows an error
            the link isn't checked, so the line gives up its reserved room */}
        <p id={statusId} role="status" className={error ? `${statusClass} edit-avatar-status-collapsed` : statusClass}>
          {statusText}
          {status === "loaded" && isEdited && <span className="sr-only">The link opens a picture.</span>}
        </p>
      </div>
    </div>
  );
}
