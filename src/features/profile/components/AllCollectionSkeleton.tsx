import type { Ref } from "react";
import Loader from "../../../shared/components/Loader.tsx";
import { PENDING_SEED } from "../utils/profileArt.ts";
import ProfileAvatar from "./ProfileAvatar.tsx";
import ProfileHero from "./ProfileHero.tsx";

interface AllCollectionSkeletonProps {
  title: string;
  label: string;
  headingRef: Ref<HTMLHeadingElement>;
}

export default function AllCollectionSkeleton({ title, label, headingRef }: AllCollectionSkeletonProps) {
  return (
    <div className="profile-page profile-page-pending profile-page-loading">
      <h1 ref={headingRef} tabIndex={-1} className="sr-only">
        {title}
      </h1>

      <ProfileHero seed={PENDING_SEED} isCompact>
        <div className="profile-card profile-all-card" aria-hidden="true">
          <span className="profile-back-link">
            <span className="profile-skeleton-bar profile-skeleton-meta" />
          </span>
          <div className="profile-all-head">
            <ProfileAvatar seed={PENDING_SEED} size="small" />
            <div className="profile-all-text">
              <span className="profile-skeleton-bar profile-skeleton-meta" />
              <span className="profile-skeleton-bar profile-skeleton-name" />
              <span className="profile-skeleton-bar profile-skeleton-label" />
            </div>
          </div>
        </div>
      </ProfileHero>

      <div className="profile-all-body site-column">
        <Loader label={label} />
      </div>
    </div>
  );
}
