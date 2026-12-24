import type { Ref } from "react";
import ErrorMessage from "../../../shared/components/ErrorMessage.tsx";
import PageTitle from "../../../shared/components/PageTitle.tsx";
import { getErrorMessage } from "../../../shared/utils/getErrorMessage.ts";
import { PENDING_SEED } from "../utils/profileArt.ts";
import ProfileAvatar from "./ProfileAvatar.tsx";
import ProfileHero from "./ProfileHero.tsx";

interface ProfileErrorStateProps {
  error: unknown;
  onRetry: () => void;
  headingRef: Ref<HTMLHeadingElement>;
}

export default function ProfileErrorState({ error, onRetry, headingRef }: ProfileErrorStateProps) {
  return (
    <div className="profile-page profile-page-pending">
      <PageTitle title="Creator profile" />
      <ProfileHero seed={PENDING_SEED}>
        <div className="profile-card">
          <div className="profile-card-main">
            <div className="profile-card-avatar" aria-hidden="true">
              <ProfileAvatar seed={PENDING_SEED} />
            </div>
            <div className="profile-identity">
              <h1 ref={headingRef} tabIndex={-1} className="profile-name">
                Creator profile
              </h1>
              <div className="profile-error">
                <ErrorMessage message={getErrorMessage(error)} onRetry={onRetry} />
              </div>
            </div>
          </div>
        </div>
      </ProfileHero>
    </div>
  );
}
