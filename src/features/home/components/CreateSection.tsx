import FeaturePoint from "./FeaturePoint.tsx";
import SampleProject from "./SampleProject.tsx";

export default function CreateSection() {
  return (
    <section className="home-spread" aria-labelledby="create-title">
      <div className="feature-copy">
        <FeaturePoint picture="quill" title="Create your lore" titleId="create-title">
          Give each novel or campaign its own project. Write entries for characters, places and creatures, then group
          them in folders.
        </FeaturePoint>
        <FeaturePoint picture="link" title="Link your entries">
          An <strong>@mention</strong> links a name in your text to its entry. You can also give a related page its own
          link below the story.
        </FeaturePoint>
      </div>
      <SampleProject />
    </section>
  );
}
