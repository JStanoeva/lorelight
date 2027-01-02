import { Link } from "react-router";
import Icon from "../../../shared/components/Icon.tsx";
import SampleStar from "./SampleStar.tsx";
import StarDust from "./StarDust.tsx";

export default function DiscoverSection() {
  return (
    <section className="home-spread" aria-labelledby="discover-title">
      <div className="discover-copy">
        <h2 id="discover-title">Discover other worlds</h2>
        <p>
          Read public lore in the catalogue. Save your favourites as stars in your constellation, where a thread
          connects entries in the same category.
        </p>
        <Link to="/lore" className="home-link">
          Browse the catalogue <Icon name="arrowRight" size={18} />
        </Link>
      </div>
      <div className="saved-sky" role="group" aria-label="Example constellation with two saved locations">
        <StarDust />
        <SampleStar title="Mossfall Wood" world="Briar & Bone" picture="forest" isThreaded />
        <SampleStar title="Little Harbour" world="The Saltwind Isles" picture="coast" />
      </div>
    </section>
  );
}
