import { Navigate, useParams, useSearchParams } from "react-router";
import NotFoundState from "../../../shared/components/NotFoundState.tsx";
import ProfileView from "../components/ProfileView.tsx";
import { DEFAULT_PROFILE_TAB } from "../constants/profileTabs.ts";
import { getProfileTab, isProfileCollection } from "../utils/getProfileTab.ts";
import { getProfileTabPath } from "../utils/profileTabText.ts";

// One route for every tab, so nothing loads again when somebody goes from one to the other
export default function ProfilePage() {
  const { userId = "", collection = DEFAULT_PROFILE_TAB } = useParams();
  const [searchParams] = useSearchParams();

  // Older links name the tab as ?tab=lore
  const olderTab = searchParams.get("tab");
  if (olderTab !== null) {
    return <Navigate to={getProfileTabPath(userId, getProfileTab(olderTab).value)} replace />;
  }

  if (!isProfileCollection(collection)) {
    return (
      <section className="page">
        <NotFoundState />
      </section>
    );
  }

  return <ProfileView userId={userId} tab={getProfileTab(collection)} />;
}
