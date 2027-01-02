import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import Icon from "../../../shared/components/Icon.tsx";
import { getCategory } from "../../lore/utils/getCategory.ts";
import { getSampleEntry, SAMPLE_FOLDERS, SAMPLE_PROJECT } from "../constants/sampleEntries.ts";
import type { SampleEntryId } from "../constants/sampleEntries.ts";
import { bringIntoView } from "../utils/bringIntoView.ts";
import SampleEntryBody from "./SampleEntryBody.tsx";
import SamplePictures from "./SamplePictures.tsx";

// An example to read and click through. It asks the database for nothing.
export default function SampleProject() {
  const [openId, setOpenId] = useState<SampleEntryId>("sky-whales");
  const [wasFollowed, setWasFollowed] = useState(false);
  const entryRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  function open(id: SampleEntryId, isFollowing: boolean) {
    // The new entry has to be on the page before it can be looked at
    flushSync(() => {
      setOpenId(id);
      setWasFollowed(isFollowing);
    });

    // A link in the text goes away with the old entry, so the focus moves to the new title. In the
    // list it stays where it is.
    if (isFollowing) {
      titleRef.current?.focus({ preventScroll: true });
    }
    if (entryRef.current && titleRef.current) {
      bringIntoView(entryRef.current, titleRef.current, isFollowing);
    }
  }

  return (
    <div className="sample-project">
      <div className="sample-index" role="group" aria-labelledby="sample-project-title">
        <h3 id="sample-project-title">
          <Icon name="book" size={19} /> {SAMPLE_PROJECT}
        </h3>
        <div className="sample-folders">
          {SAMPLE_FOLDERS.map(({ name, entries }) => (
            <div key={name}>
              <div className="sample-folder">
                <Icon name="folder" /> {name}
                <small>{entries.length}</small>
              </div>
              {entries.map((id) => {
                const entry = getSampleEntry(id);
                const category = getCategory(entry.category);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => open(id, false)}
                    aria-controls="sample-entry"
                    aria-pressed={id === openId}
                  >
                    <Icon name={category.icon} className={category.starClassName} /> <span>{entry.name}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* After a link the focus is on the title, so the change isn't read out a second time */}
      <article
        ref={entryRef}
        id="sample-entry"
        className="sample-entry"
        aria-label="Example lore entry"
        aria-live={wasFollowed ? "off" : "polite"}
        aria-atomic="true"
      >
        <SamplePictures openId={openId} />
        <SampleEntryBody entry={getSampleEntry(openId)} titleRef={titleRef} onFollow={(id) => open(id, true)} />
      </article>
    </div>
  );
}
