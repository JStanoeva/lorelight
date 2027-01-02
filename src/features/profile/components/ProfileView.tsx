import { useEffect, useRef } from "react";
import { useNavigate } from "react-router";
import ErrorMessage from "../../../shared/components/ErrorMessage.tsx";
import NotFoundState from "../../../shared/components/NotFoundState.tsx";
import PageTitle from "../../../shared/components/PageTitle.tsx";
import { useHasDraft } from "../../../shared/hooks/useHasDraft.ts";
import { getDraftKey, writeDraft } from "../../../shared/utils/editDraft.ts";
import { readCancelled, readSession, removeCancelled } from "../../../shared/utils/editSession.ts";
import { getErrorMessage } from "../../../shared/utils/getErrorMessage.ts";
import { useAuth } from "../../auth/hooks/useAuth.ts";
import type { ProfileTab } from "../constants/profileTabs.ts";
import { useProfile } from "../hooks/useProfile.ts";
import { useRetryFocus } from "../hooks/useRetryFocus.ts";
import { getSpotlightProject } from "../utils/profileLists.ts";
import { getProfileTabPath, getProfileTitle } from "../utils/profileTabText.ts";
import ProfileCollectionList from "./ProfileCollectionList.tsx";
import ProfileEditor from "./ProfileEditor.tsx";
import ProfileHeader from "./ProfileHeader.tsx";
import ProfileLoading from "./ProfileLoading.tsx";
import ProfileTabs from "./ProfileTabs.tsx";
import "../styles/profile.css";

interface ProfileViewProps {
  userId: string;
  tab: ProfileTab;
  // At the address for editing
  isEditing: boolean;
}

// The same page for reading and editing, so everything around the name stays in place
export default function ProfileView({ userId, tab, isEditing: isEditAddress }: ProfileViewProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { profile, lists, isLoading, error, refetch } = useProfile(userId);
  const { headingRef, retry } = useRetryFocus(isLoading, refetch);
  const editLinkRef = useRef<HTMLAnchorElement>(null);
  const draftKey = user && user.id === profile?.id ? getDraftKey(user.id, "profile", user.id) : null;
  // Like an entry, a profile stays in editing until Done or Cancel, also while other pages are open
  const isInEditing = draftKey !== null && readSession(draftKey) !== null;
  const isEditing = isEditAddress || isInEditing;
  const wasEditing = useRef(isEditing);
  const isUnsaved = useHasDraft(isEditing ? null : draftKey);
  const cancelled = draftKey && !isEditing ? readCancelled(draftKey) : null;

  const editPath = getProfileTabPath("edit", tab.value);
  const isAddressMissing = isInEditing && !isEditAddress;
  useEffect(() => {
    if (isAddressMissing) {
      navigate(editPath, { replace: true });
    }
  }, [isAddressMissing, editPath, navigate]);

  // The button that ended the editing is gone, so the focus returns to the one that started it
  useEffect(() => {
    if (wasEditing.current && !isEditing && document.activeElement === document.body) {
      editLinkRef.current?.focus({ preventScroll: true });
    }
    wasEditing.current = isEditing;
  }, [isEditing]);

  if (isLoading) {
    return <ProfileLoading tab={tab} headingRef={headingRef} />;
  }

  if (error) {
    return (
      <div className="archive-page">
        <PageTitle title="Creator profile" />
        <div className="page-head">
          <h1 ref={headingRef} tabIndex={-1}>
            Creator profile
          </h1>
        </div>
        <ErrorMessage message={getErrorMessage(error)} onRetry={retry} />
      </div>
    );
  }

  // An invalid id or an unknown creator; tabIndex -1 because focus can land here after Try again
  if (!profile) {
    return (
      <section ref={headingRef} tabIndex={-1} className="page">
        <NotFoundState title="Creator not found" text="This creator doesn't exist, or the link is incomplete." />
      </section>
    );
  }

  // As words that aren't saved yet, which the editor saves at once
  function handleBringBack() {
    if (draftKey && cancelled) {
      writeDraft(draftKey, cancelled);
      removeCancelled(draftKey);
      navigate(editPath, { replace: true });
    }
  }

  const spotlight = getSpotlightProject(lists.projects);

  return (
    <div className="archive-page">
      <PageTitle title={isEditing ? "Edit profile" : getProfileTitle(tab, profile.display_name)} />
      {isEditing && draftKey ? (
        <ProfileEditor
          key={draftKey}
          draftKey={draftKey}
          profile={profile}
          spotlight={spotlight}
          readPath={getProfileTabPath(profile.id, tab.value)}
        />
      ) : (
        <ProfileHeader
          headingRef={headingRef}
          editLinkRef={editLinkRef}
          profile={profile}
          spotlight={spotlight}
          editPath={draftKey && editPath}
          isUnsaved={isUnsaved}
          onBringBack={cancelled ? handleBringBack : undefined}
        />
      )}
      <ProfileTabs addressId={isEditing ? "edit" : profile.id} activeTab={tab} lists={lists} />
      <ProfileCollectionList tab={tab} lists={lists} profile={profile} viewerId={user?.id} />
    </div>
  );
}
