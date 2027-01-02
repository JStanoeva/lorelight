import type { Ref } from "react";
import Loader from "../../../shared/components/Loader.tsx";
import type { ProfileTab } from "../constants/profileTabs.ts";
import ProfileCrest from "./ProfileCrest.tsx";
import "../styles/profile-loading.css";

const GHOSTS = [1, 2, 3];

function GhostCard() {
  return (
    <span className="ghost-card">
      <span className="ghost-picture" />
      <span className="ghost-words">
        <span className="ghost-bar ghost-title" />
        <span className="ghost-bar ghost-facts" />
      </span>
    </span>
  );
}

function GhostRow() {
  return (
    <span className="lore-item">
      <span className="lore-item-mark ghost-mark" />
      <span className="ghost-words">
        <span className="ghost-bar ghost-facts" />
        <span className="ghost-bar ghost-title" />
      </span>
    </span>
  );
}

interface ProfileLoadingProps {
  tab: ProfileTab;
  headingRef: Ref<HTMLHeadingElement>;
}

// Portrait and name are all that every profile has: a bio, a project or the tabs' places aren't known
// yet, and nothing may stand here only to go away again
export default function ProfileLoading({ tab, headingRef }: ProfileLoadingProps) {
  const isGrid = tab.value === "projects";
  const Ghost = isGrid ? GhostCard : GhostRow;

  return (
    <div className="archive-page">
      <h1 ref={headingRef} tabIndex={-1} className="sr-only">
        Creator profile
      </h1>

      <div className="profile-head" aria-hidden="true">
        <div className="profile-about">
          <div className="profile-person">
            <ProfileCrest />
            <div className="profile-names">
              <span className="ghost-bar ghost-name" />
              <span className="ghost-bar ghost-facts" />
            </div>
          </div>
        </div>
      </div>

      <div className="profile-loading-list">
        <div className={isGrid ? "project-grid" : "lore-items"} aria-hidden="true">
          {GHOSTS.map((ghost) => (
            <Ghost key={ghost} />
          ))}
        </div>
        <div className="profile-loading-status">
          <Loader label="Loading profile…" />
        </div>
      </div>
    </div>
  );
}
