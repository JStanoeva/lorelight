import { Fragment } from "react";
import WriterText from "../../../../shared/components/WriterText.tsx";

interface OlderNamesProps {
  // What visitors read
  names: string[];
  isLocked: boolean;
  onReplace: () => void;
}

// A private entry has got a new name, and a page that others already read doesn't give it away
export default function OlderNames({ names, isLocked, onReplace }: OlderNamesProps) {
  return (
    <p className="older-names">
      Visitors still read{" "}
      {names.map((name, index) => (
        <Fragment key={name}>
          {index > 0 && ", "}“<WriterText text={name} />”
        </Fragment>
      ))}
      .{" "}
      <button type="button" disabled={isLocked} onClick={onReplace}>
        {names.length === 1 ? "Use the new name" : "Use the new names"}
      </button>
    </p>
  );
}
