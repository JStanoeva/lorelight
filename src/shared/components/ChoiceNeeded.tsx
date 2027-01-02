import { Link } from "react-router";

interface ChoiceNeededProps {
  noun: "entry" | "project" | "profile";
  // Where the saved version can be read
  path: string;
  // Others can read it by now. Otherwise it was changed somewhere else.
  isNewlyPublic: boolean;
  // Something was hidden in the other version
  hasNewlyHidden?: boolean;
  onKeepMine: () => void;
}

// Nothing more is saved until the writer has decided about the words on the page
export default function ChoiceNeeded({ noun, path, isNewlyPublic, hasNewlyHidden, onKeepMine }: ChoiceNeededProps) {
  return (
    <div role="alert" className="alert-error">
      {isNewlyPublic ? (
        <p>
          Others can read this {noun} now. Your latest changes are from before that, so they haven&apos;t been saved yet.
        </p>
      ) : (
        <p>
          This {noun} was changed somewhere else while you were writing, maybe in another tab. Nothing has been saved
          over it, and your words are still here.
          {hasNewlyHidden && " What was hidden there is marked “Only me” here now, too."}
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <button type="button" className="btn btn-ghost" onClick={onKeepMine}>
          {isNewlyPublic ? "Save my changes" : "Save mine instead"}
        </button>
        <Link to={path} target="_blank">
          {isNewlyPublic ? "Show what others read" : "Show the other version"}
        </Link>
      </div>
    </div>
  );
}
