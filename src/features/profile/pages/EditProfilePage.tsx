import { useRef } from "react";
import { useNavigate } from "react-router";
import ErrorMessage from "../../../shared/components/ErrorMessage.tsx";
import Loader from "../../../shared/components/Loader.tsx";
import NotFoundState from "../../../shared/components/NotFoundState.tsx";
import PageTitle from "../../../shared/components/PageTitle.tsx";
import { getErrorMessage } from "../../../shared/utils/getErrorMessage.ts";
import ProfileForm from "../components/ProfileForm.tsx";
import { useOwnProfile } from "../hooks/useOwnProfile.ts";
import { forgetProfile } from "../hooks/useProfile.ts";
import { profileService } from "../services/profileService.ts";
import { toProfileFormValues } from "../utils/profileValidation.ts";
import type { ProfilePayload } from "../utils/profileValidation.ts";
import "../styles/edit-profile.css";

// Only the logged-in user's own profile can be edited, so the address has no id
export default function EditProfilePage() {
  const navigate = useNavigate();
  const { profile, isLoading, error, refetch } = useOwnProfile();
  const headingRef = useRef<HTMLHeadingElement>(null);

  async function handleSave(id: string, payload: ProfilePayload) {
    const updated = await profileService.updateProfile(id, payload);

    // No row was updated (e.g. the session ended in another tab)
    if (!updated) {
      return "Your profile couldn't be saved. Reload the page and try again.";
    }

    forgetProfile();
    navigate(`/profile/${id}`);
  }

  // Try again disappears once pressed, so focus moves to the page's h1, which stays
  function handleRetry() {
    refetch();
    headingRef.current?.focus();
  }

  if (!isLoading && !error && !profile) {
    return (
      <section className="page">
        <NotFoundState title="Profile not found" text="This profile doesn't exist." />
      </section>
    );
  }

  let content;

  if (isLoading) {
    content = <Loader label="Loading your profile…" />;
  } else if (error) {
    content = <ErrorMessage message={getErrorMessage(error)} onRetry={handleRetry} />;
  } else if (profile) {
    content = (
      <>
        <p className="mb-8 text-parchment-300 wrap-anywhere">
          Editing <span className="font-semibold text-parchment-100">@{profile.username}</span>
        </p>
        <ProfileForm
          key={profile.id}
          profileId={profile.id}
          initialValues={toProfileFormValues(profile)}
          cancelTo={`/profile/${profile.id}`}
          onSubmit={(payload) => handleSave(profile.id, payload)}
        />
      </>
    );
  }

  return (
    <section className="page">
      <PageTitle title="Edit Profile" />
      <div className="mx-auto max-w-2xl">
        <h1 ref={headingRef} tabIndex={-1} className="page-title">
          Edit Profile
        </h1>
        <div className="mt-2">{content}</div>
      </div>
    </section>
  );
}
