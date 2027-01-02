import FeaturePoint from "./FeaturePoint.tsx";
import SampleWriterPage from "./SampleWriterPage.tsx";

export default function CustomizeSection() {
  return (
    <section className="home-spread is-reversed" aria-labelledby="customize-title">
      <div className="feature-copy">
        <FeaturePoint picture="palette" title="Customize each entry" titleId="customize-title">
          Choose a cover, style the text and arrange facts side by side. Drag images, quotes and tables into place.
        </FeaturePoint>
        <FeaturePoint picture="key" title="Choose what to share">
          Projects and entries start private. Even on a public page, readers won’t see fields marked{" "}
          <strong>Only me</strong>.
        </FeaturePoint>
      </div>
      <SampleWriterPage />
    </section>
  );
}
