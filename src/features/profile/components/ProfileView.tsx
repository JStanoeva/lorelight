import ErrorMessage from "../../../shared/components/ErrorMessage.tsx";
import NotFoundState from "../../../shared/components/NotFoundState.tsx";
import PageTitle from "../../../shared/components/PageTitle.tsx";
import { getErrorMessage } from "../../../shared/utils/getErrorMessage.ts";
import { useAuth } from "../../auth/hooks/useAuth.ts";
import type { ProfileTab } from "../constants/profileTabs.ts";
import { useProfile } from "../hooks/useProfile.ts";
import { useRetryFocus } from "../hooks/useRetryFocus.ts";
import { getSpotlightProject } from "../utils/profileLists.ts";
import { getProfileTitle } from "../utils/profileTabText.ts";
import ProfileCollectionList from "./ProfileCollectionList.tsx";
import ProfileHeader from "./ProfileHeader.tsx";
import ProfileLoading from "./ProfileLoading.tsx";
import ProfileTabs from "./ProfileTabs.tsx";
import "../styles/profile.css";

interface ProfileViewProps {
  userId: string;
  tab: ProfileTab;
}

export default function ProfileView({ userId, tab }: ProfileViewProps) {
  const { user } = useAuth();
  const { profile, lists, isLoading, error, refetch } = useProfile(userId);
  const { headingRef, retry } = useRetryFocus(isLoading, refetch);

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

  return (
    <div className="archive-page">
      <PageTitle title={getProfileTitle(tab, profile.display_name)} />
      <ProfileHeader
        profile={profile}
        spotlight={getSpotlightProject(lists.projects)}
        isOwner={user?.id === profile.id}
        headingRef={headingRef}
      />
      <ProfileTabs profileId={profile.id} activeTab={tab} lists={lists} />
      <ProfileCollectionList tab={tab} lists={lists} profile={profile} viewerId={user?.id} />
    </div>
  );
}
