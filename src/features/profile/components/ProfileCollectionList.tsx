import { Link } from "react-router";
import CreatorLink from "../../../shared/components/CreatorLink.tsx";
import EmptyState from "../../../shared/components/EmptyState.tsx";
import Icon from "../../../shared/components/Icon.tsx";
import LoreListItem from "../../lore/components/LoreListItem.tsx";
import VisibilityFlag from "../../lore/components/VisibilityFlag.tsx";
import { getVisibility } from "../../lore/utils/visibility.ts";
import ProjectCard from "../../projects/components/ProjectCard.tsx";
import type { ProfileTab } from "../constants/profileTabs.ts";
import type { ProfileLists } from "../hooks/useProfile.ts";
import type { Profile } from "../services/profileService.ts";
import { sortByNewest } from "../utils/profileLists.ts";
import { getEmptyState } from "../utils/profileTabText.ts";

type ProfileEntry = ProfileLists["lore" | "constellation" | "appreciated"][number];

interface ProfileCollectionListProps {
  tab: ProfileTab;
  lists: ProfileLists;
  profile: Profile;
  viewerId: string | undefined;
}

// Everything in the chosen tab, the newest first
export default function ProfileCollectionList({ tab, lists, profile, viewerId }: ProfileCollectionListProps) {
  const isOwner = viewerId === profile.id;

  // The viewer's own entries say who can see them, all others who wrote them. On the Lore tab that
  // would be the name at the top of the page, over and over.
  function renderEnd(entry: ProfileEntry) {
    if (entry.author_id === viewerId) {
      return (
        <span className="lore-item-flag">
          <VisibilityFlag visibility={getVisibility(entry, entry.project)} />
        </span>
      );
    }

    return tab.value === "lore" ? null : (
      <CreatorLink userId={entry.author_id} profile={entry.author} hasHandle={false} />
    );
  }

  let content;

  if (lists[tab.value].length === 0) {
    const { title, text, action } = getEmptyState(tab, isOwner, profile.display_name);
    content = (
      <EmptyState title={title} text={text}>
        {action && (
          <Link to={action.to} className="btn btn-ghost">
            {action.label}
          </Link>
        )}
      </EmptyState>
    );
  } else if (tab.value === "projects") {
    content = (
      <ul className="project-grid">
        {sortByNewest(lists.projects, tab.dateField).map((project) => (
          <li key={project.id}>
            <ProjectCard project={project} showVisibility={isOwner} />
          </li>
        ))}
      </ul>
    );
  } else {
    content = (
      <ul className="lore-items">
        {sortByNewest<ProfileEntry>(lists[tab.value], tab.dateField).map((entry) => (
          <li key={entry.id}>
            <LoreListItem entry={entry}>{renderEnd(entry)}</LoreListItem>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <>
      {isOwner && (
        <div className="profile-note">
          <p>{tab.ownerNote}</p>
          {tab.value === "constellation" && lists.constellation.length > 0 && (
            <Link to="/constellation" className="profile-board-link">
              Open board
              <Icon name="arrowRight" size={16} />
            </Link>
          )}
        </div>
      )}
      {content}
    </>
  );
}
