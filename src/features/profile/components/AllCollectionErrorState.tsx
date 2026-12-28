import type { Ref } from "react";
import { Link } from "react-router";
import ErrorMessage from "../../../shared/components/ErrorMessage.tsx";
import PageTitle from "../../../shared/components/PageTitle.tsx";
import { getErrorMessage } from "../../../shared/utils/getErrorMessage.ts";
import type { ProfileTab } from "../constants/profileTabs.ts";
import { PENDING_SEED } from "../utils/profileArt.ts";
import { getAllPageFallbackTitle } from "../utils/profileTabText.ts";
import ProfileAvatar from "./ProfileAvatar.tsx";
import ProfileHero from "./ProfileHero.tsx";

interface AllCollectionErrorStateProps {
  userId: string | undefined;
  tab: ProfileTab;
  error: unknown;
  onRetry: () => void;
  headingRef: Ref<HTMLHeadingElement>;
}

// Laid out like AllCollectionSkeleton, so nothing moves between loading, an error and Try again
export default function AllCollectionErrorState({
  userId,
  tab,
  error,
  onRetry,
  headingRef,
}: AllCollectionErrorStateProps) {
  const title = getAllPageFallbackTitle(tab);

  return (
    <div className="profile-page profile-page-pending">
      <PageTitle title={title} />
      <ProfileHero seed={PENDING_SEED} isCompact>
        <header className="profile-card profile-all-card">
          <Link to={`/profile/${userId}?tab=${tab.value}`} className="profile-back-link">
            <span aria-hidden="true" className="arrow">←</span>
            Back to the profile
          </Link>

          <div className="profile-all-head">
            <ProfileAvatar seed={PENDING_SEED} size="small" />
            <div className="profile-all-text profile-all-text-error">
              <h1 ref={headingRef} tabIndex={-1} className="profile-all-title">
                {title}
              </h1>
            </div>
          </div>
        </header>
      </ProfileHero>

      <div className="profile-all-body site-column">
        <ErrorMessage message={getErrorMessage(error)} onRetry={onRetry} />
      </div>
    </div>
  );
}
