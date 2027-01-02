import type { Ref } from "react";
import Icon from "../../../shared/components/Icon.tsx";
import CategoryLabel from "../../lore/components/CategoryLabel.tsx";
import { getCategory } from "../../lore/utils/getCategory.ts";
import { getSampleEntry, SAMPLE_PROJECT } from "../constants/sampleEntries.ts";
import type { SampleEntry, SampleEntryId } from "../constants/sampleEntries.ts";

interface SampleEntryBodyProps {
  entry: SampleEntry;
  titleRef: Ref<HTMLHeadingElement>;
  onFollow: (id: SampleEntryId) => void;
}

export default function SampleEntryBody({ entry, titleRef, onFollow }: SampleEntryBodyProps) {
  const related = getSampleEntry(entry.related);

  return (
    <div className="sample-body">
      <CategoryLabel value={entry.category} />
      <h3 ref={titleRef} tabIndex={-1}>
        {entry.name}
      </h3>
      <p>
        {entry.text.map((part) =>
          typeof part === "string" ? (
            part
          ) : (
            <button
              key={part.opens}
              type="button"
              onClick={() => onFollow(part.opens)}
              aria-label={`${part.label} · Read ${getSampleEntry(part.opens).name}`}
            >
              {part.label}
            </button>
          ),
        )}
      </p>
      <button type="button" onClick={() => onFollow(related.id)} className="sample-related">
        <Icon name={getCategory(related.category).icon} size={19} />
        <span>
          {related.name}
          <small>{SAMPLE_PROJECT}</small>
        </span>
        <Icon name="arrowRight" size={17} />
      </button>
    </div>
  );
}
