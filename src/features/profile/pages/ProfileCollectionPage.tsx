import { useParams } from "react-router";
import NotFoundState from "../../../shared/components/NotFoundState.tsx";
import AllCollectionView from "../components/AllCollectionView.tsx";
import { getProfileTab, isProfileCollection } from "../utils/getProfileTab.ts";
import "../styles/profile.css";

export default function ProfileCollectionPage() {
  const { userId, collection } = useParams();

  if (!isProfileCollection(collection)) {
    return (
      <section className="page">
        <NotFoundState />
      </section>
    );
  }

  return <AllCollectionView userId={userId} tab={getProfileTab(collection)} />;
}
