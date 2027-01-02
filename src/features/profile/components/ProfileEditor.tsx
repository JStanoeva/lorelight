import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FocusEvent, KeyboardEvent, SubmitEvent } from "react";
import { flushSync } from "react-dom";
import { useNavigate } from "react-router";
import ChoiceNeeded from "../../../shared/components/ChoiceNeeded.tsx";
import DoneButtons from "../../../shared/components/DoneButtons.tsx";
import ErrorMessage from "../../../shared/components/ErrorMessage.tsx";
import Icon from "../../../shared/components/Icon.tsx";
import InlineText from "../../../shared/components/InlineText.tsx";
import PictureDialog from "../../../shared/components/PictureDialog.tsx";
import StepButtons from "../../../shared/components/StepButtons.tsx";
import { useFormErrors } from "../../../shared/hooks/useFormErrors.ts";
import { useImageCheck } from "../../../shared/hooks/useImageCheck.ts";
import { useSaveShortcut } from "../../../shared/hooks/useSaveShortcut.ts";
import { useValueHistory } from "../../../shared/hooks/useValueHistory.ts";
import { isBlank } from "../../../shared/utils/cleanText.ts";
import { readDraft } from "../../../shared/utils/editDraft.ts";
import { readSession } from "../../../shared/utils/editSession.ts";
import { isComposing } from "../../../shared/utils/isComposing.ts";
import type { ProjectSummary } from "../../projects/services/projectService.ts";
import { useProfileSaving } from "../hooks/useProfileSaving.ts";
import type { Profile } from "../services/profileService.ts";
import { getStarColor } from "../utils/getStarColor.ts";
import { openProfile } from "../utils/profileDraft.ts";
import { BIO_MAX, DISPLAY_NAME_MAX, validateProfile } from "../utils/profileValidation.ts";
import type { ProfileValues } from "../utils/profileValidation.ts";
import ProfileAvatarImage from "./ProfileAvatarImage.tsx";
import ProfileCrest from "./ProfileCrest.tsx";
import ProfileFacts from "./ProfileFacts.tsx";
import ProfileSpotlight from "./ProfileSpotlight.tsx";
import StarColorMenu from "./StarColorMenu.tsx";
import "../styles/edit-profile.css";

interface ProfileEditorProps {
  draftKey: string;
  profile: Profile;
  spotlight: ProjectSummary | null;
  // The same page for reading
  readPath: string;
}

// The top of the profile while its owner writes: the same portrait and words, now editable
export default function ProfileEditor({ draftKey, profile, spotlight, readPath }: ProfileEditorProps) {
  const navigate = useNavigate();
  const [opening] = useState(() =>
    openProfile(profile, { draft: readDraft(draftKey)?.content, session: readSession(draftKey) }),
  );
  // The last words are on their way, and then the page closes
  const [isPending, setIsPending] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const { values, announcement, steps, ...editing } = useValueHistory({
    start: opening.values,
    formRef,
    isLocked: isPending,
  });
  const { getShownError, handleBlur, validateBeforeSubmit } = useFormErrors(values, validateProfile);
  const saving = useProfileSaving({ draftKey, opening, profile, values, onFollow: editing.follow });
  const [isPictureOpen, setIsPictureOpen] = useState(false);
  const nameRef = useRef<HTMLTextAreaElement>(null);
  useSaveShortcut(formRef);
  const pictureStatus = useImageCheck(values.avatar_url || null);
  const starColor = getStarColor(values.star_color);

  // The writer goes on behind the last letter of the name
  useEffect(() => {
    const field = nameRef.current;
    field?.focus({ preventScroll: true });
    field?.setSelectionRange(field.value.length, field.value.length);
  }, []);

  function write(changes: Partial<ProfileValues>) {
    saving.prepareToWrite();
    editing.write(changes);
  }

  function handleChange(event: ChangeEvent<HTMLTextAreaElement>) {
    saving.prepareToWrite();
    editing.handleChange(event);
  }

  // Enter ends the name
  function handleNameKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !isComposing(event)) {
      event.preventDefault();
      const bio = event.currentTarget.form?.elements.namedItem("bio");
      if (bio instanceof HTMLElement) {
        bio.focus();
      }
    }
  }

  // A name that was taken away comes back, and Undo never brings an empty one
  function restoreName() {
    editing.restore("display_name", saving.profile.display_name);
  }

  function handleNameBlur(event: FocusEvent<HTMLTextAreaElement>) {
    handleBlur(event);
    restoreName();
  }

  // Everything saves itself, and this waits until all of it has arrived. `replace`, so Back doesn't
  // open the editor again.
  async function finish(close: () => Promise<boolean>) {
    setIsPending(true);
    const isDone = await close();
    setIsPending(false);
    if (!isDone || !saving.close()) {
      return;
    }

    // The writer may have opened another tab or another page while it was saving
    const { pathname } = window.location;
    const shownPath = pathname.replace(/^\/profile\/edit(?=\/|$)/, `/profile/${profile.id}`);
    if (shownPath !== pathname) {
      navigate(shownPath, { replace: true });
    }
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (isPending) {
      return;
    }

    // With Ctrl+S the name can still have the focus. The form goes on once it has the old one again.
    if (isBlank(values.display_name) && !isBlank(saving.profile.display_name)) {
      restoreName();
      setTimeout(() => form.requestSubmit());
      return;
    }
    if (validateBeforeSubmit(form)) {
      void finish(saving.finish);
    }
  }

  function handleCancel() {
    void finish(() => saving.cancel(() => flushSync(() => editing.restart(saving.start))));
  }

  // The message goes away with its button, so the focus moves to Done
  function handleKeepMine() {
    formRef.current?.querySelector<HTMLElement>("[type='submit']")?.focus({ preventScroll: true });
    saving.keepMine();
  }

  let note = "";
  if (!saving.isKept) {
    note = "This browser has no room to keep unsaved words. Please stay on this page until they're saved.";
  } else if (pictureStatus === "failed") {
    note = "This link doesn't open a picture, so a drawn sky is shown instead.";
  } else if (opening.isRecovered) {
    note = "Your unsaved changes are back.";
  }

  return (
    <>
      <form ref={formRef} className="profile-head" noValidate onSubmit={handleSubmit}>
        <div className="profile-about">
          <div className="profile-person">
            <ProfileCrest
              starColor={starColor}
              action={
                <button
                  type="button"
                  className="profile-photo-button"
                  data-line="avatar_url"
                  aria-label="Change picture"
                  aria-haspopup="dialog"
                  title="Change picture"
                  disabled={isPending}
                  onClick={() => setIsPictureOpen(true)}
                >
                  <Icon name="photo" size={16} />
                </button>
              }
            >
              <ProfileAvatarImage src={values.avatar_url || null} seed={profile.id} tint={starColor.tint} />
            </ProfileCrest>

            <div className="profile-names">
              <InlineText
                as="h1"
                className="profile-name"
                ref={nameRef}
                label="Display name"
                name="display_name"
                value={values.display_name}
                limit={DISPLAY_NAME_MAX}
                isOneLine
                placeholder="Display name"
                readOnly={isPending}
                autoComplete="off"
                spellCheck={false}
                onChange={handleChange}
                onBlur={handleNameBlur}
                onKeyDown={handleNameKeyDown}
                error={getShownError("display_name")}
              />
              <ProfileFacts profile={profile} />
            </div>
          </div>

          <div className="profile-bio-field">
            <InlineText
              className="profile-bio"
              label="Bio"
              name="bio"
              value={values.bio}
              limit={BIO_MAX}
              placeholder="About you"
              readOnly={isPending}
              onChange={handleChange}
              onBlur={handleBlur}
              error={getShownError("bio")}
            />
          </div>

          <div className="profile-edit-bar">
            <DoneButtons
              status={saving.status}
              isKept={saving.isKept}
              isWaiting={isPending}
              isPublishing={false}
              onCancel={handleCancel}
            />
            <StepButtons {...steps} />
            <StarColorMenu
              value={values.star_color}
              disabled={isPending}
              onChoose={(star_color) => write({ star_color })}
            />
          </div>

          {/* Always rendered, so screen readers notice when its text changes */}
          <p role="status" className="profile-edit-note">
            {note}
          </p>
          <p role="status" className="sr-only">
            <span key={announcement.count}>{announcement.text}</span>
          </p>
          {saving.problem && (
            <div className="profile-edit-problem">
              <ErrorMessage message={saving.problem} />
            </div>
          )}
          {saving.hasQuestion && (
            <div className="profile-edit-problem">
              <ChoiceNeeded noun="profile" path={readPath} isNewlyPublic={false} onKeepMine={handleKeepMine} />
            </div>
          )}
        </div>

        {spotlight && <ProfileSpotlight project={spotlight} />}
      </form>

      {/* Outside the form, because it has a form of its own */}
      {isPictureOpen && (
        <PictureDialog
          title="Change picture"
          url={values.avatar_url}
          onChoose={(avatar_url) => write({ avatar_url })}
          onRemove={values.avatar_url ? () => write({ avatar_url: "" }) : undefined}
          onClose={() => setIsPictureOpen(false)}
        />
      )}
    </>
  );
}
