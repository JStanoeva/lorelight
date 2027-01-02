import Icon from "../../../shared/components/Icon.tsx";
import CategoryLabel from "../../lore/components/CategoryLabel.tsx";
import { useColorMode } from "../../../shared/hooks/useColorMode.ts";

// Mira's whole page, as only its writer sees it
export default function SampleWriterPage() {
  const mode = useColorMode();

  return (
    <article className="writer-page" aria-label="Example of a public entry as seen by its writer">
      <img
        src={`/home/song-bottle-${mode}.webp`}
        alt="A sky whale swimming among stars in a blue glass bottle"
        width="472"
        height="420"
        loading="lazy"
        className="writer-bottle"
      />
      <div className="writer-head">
        <CategoryLabel value="character" />
        <small>
          <Icon name="globe" size={14} />
          Public
        </small>
      </div>
      <h3>Mira Finch</h3>
      <dl>
        <div>
          <dt>Age</dt>
          <dd>27</dd>
        </div>
        <div>
          <dt>Occupation</dt>
          <dd>Collector</dd>
        </div>
        <div>
          <dt>Home</dt>
          <dd>Lantern Vale</dd>
        </div>
      </dl>
      <blockquote>“If you’ve lost something, leave the window open. It knows the way back.”</blockquote>
      <div className="writer-secret">
        <span>
          <Icon name="lock" size={14} /> Only me
        </span>
        <p>
          <Icon name="flare" size={17} className="fill-current" />
          The song in the bottle is the lullaby her mother used to sing.
        </p>
      </div>
    </article>
  );
}
