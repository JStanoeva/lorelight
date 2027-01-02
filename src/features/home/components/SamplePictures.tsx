import DrawnPicture from "../../../shared/components/DrawnPicture.tsx";
import { getCategory } from "../../lore/utils/getCategory.ts";
import { SAMPLE_ENTRIES } from "../constants/sampleEntries.ts";
import type { SampleEntryId } from "../constants/sampleEntries.ts";
import { useColorMode } from "../../../shared/hooks/useColorMode.ts";

// A little less than their real width on phones: five pictures for very sharp screens would be 1 MB
const SIZES = "(max-width: 47.5rem) 20rem, 32rem";

// All of them lie on top of each other and load when the example comes near, so that opening
// another entry doesn't flash
export default function SamplePictures({ openId }: { openId: SampleEntryId }) {
  const mode = useColorMode();

  return (
    <div className="sample-pictures">
      {SAMPLE_ENTRIES.map(({ id, category }) => (
        <div key={id} className={id === openId ? undefined : "invisible"}>
          {id === "lost-things" ? (
            <img
              src={`/home/lost-things-${mode}.webp`}
              alt="A lantern by the cottage door and a cat on the fence at the edge of the lake"
              loading="lazy"
            />
          ) : (
            <DrawnPicture name={getCategory(category).picture} sizes={SIZES} />
          )}
        </div>
      ))}
    </div>
  );
}
