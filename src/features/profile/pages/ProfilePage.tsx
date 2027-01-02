import { Navigate, useParams, useSearchParams } from "react-router";
import NotFoundState from "../../../shared/components/NotFoundState.tsx";
import AuthGuard from "../../auth/guards/AuthGuard.tsx";
import { useAuth } from "../../auth/hooks/useAuth.ts";
import ProfileView from "../components/ProfileView.tsx";
import { DEFAULT_PROFILE_TAB } from "../constants/profileTabs.ts";
import { getProfileTab, isProfileCollection } from "../utils/getProfileTab.ts";
import { getProfileTabPath } from "../utils/profileTabText.ts";

// The same page for every tab, for reading and for editing, so nothing loads again in between.
// `isEditing`: the user's own profile, whose address has no id.
export default function ProfilePage({ isEditing = false }: { isEditing?: boolean }) {
  const { userId: shownId = "", collection = DEFAULT_PROFILE_TAB } = useParams();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const userId = isEditing ? user?.id : shownId;

  if (userId === undefined) {
    return <AuthGuard />;
  }

  // Older links name the tab as ?tab=lore
  const olderTab = searchParams.get("tab");
  if (olderTab !== null) {
    return <Navigate to={getProfileTabPath(userId, getProfileTab(olderTab).value)} replace />;
  }

  if (!isProfileCollection(collection)) {
    return (
      <section className="archive-page">
        <NotFoundState />
      </section>
    );
  }

  return <ProfileView userId={userId} tab={getProfileTab(collection)} isEditing={isEditing} />;
}
