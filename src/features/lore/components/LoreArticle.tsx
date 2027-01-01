import { useMemo, useState } from "react";
import type { Ref } from "react";
import { Link } from "react-router";
import type { AppreciationChange } from "../../appreciation/utils/appreciationCount.ts";
import CancelledNote from "../../../shared/components/CancelledNote.tsx";
import CreatorLink from "../../../shared/components/CreatorLink.tsx";
import Icon from "../../../shared/components/Icon.tsx";
import Loader from "../../../shared/components/Loader.tsx";
import UnsavedNote from "../../../shared/components/UnsavedNote.tsx";
import WriterText from "../../../shared/components/WriterText.tsx";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";
import type { LinkedLore, LoreDetails } from "../services/loreService.ts";
import { getEntryTitle } from "../utils/entryTitle.ts";
import { getLinkedLoreById } from "../utils/linkedLore.ts";
import { getEntryRows, getEntryWords, withHiddenFields } from "../utils/loreBody.ts";
import { getReadingMinutes } from "../utils/readingMinutes.ts";
import { getVisibility } from "../utils/visibility.ts";
import LoreBody from "./body/LoreBody.tsx";
import CategoryLabel from "./CategoryLabel.tsx";
import EntryPicture from "./EntryPicture.tsx";
import LoreReactions from "./LoreReactions.tsx";
import VisibilityFlag from "./VisibilityFlag.tsx";
import "../styles/lore-details.css";

interface LoreArticleProps {
  headingRef: Ref<HTMLHeadingElement>;
  editLinkRef: Ref<HTMLAnchorElement>;
  entry: LoreDetails;
  linkedLore: LinkedLore[];
  folderLabel: string;
  isOwner: boolean;
  isUnsaved: boolean;
  // Cancel took the latest changes away, and this browser still has them
  onBringBack?: () => void;
  // The editor is on its way
  isEditing: boolean;
  // Only the top of the page is known so far
  areWordsMissing: boolean;
  // A newer version may be on its way
  isRefreshing: boolean;
  onAppreciationChange: (change: AppreciationChange) => void;
}

export default function LoreArticle({
  headingRef,
  editLinkRef,
  entry,
  linkedLore,
  folderLabel,
  isOwner,
  isUnsaved,
  onBringBack,
  isEditing,
  areWordsMissing,
  isRefreshing,
  onAppreciationChange,
}: LoreArticleProps) {
  const [wantsReaderView, setWantsReaderView] = useState(false);

  // useMemo: a long entry isn't read again each time the page around it is drawn
  const hasHiddenFields = useMemo(
    () => isOwner && getEntryRows(withHiddenFields(entry)).flat().some((field) => field.isHidden),
    [entry, isOwner],
  );
  const isReaderView = hasHiddenFields && wantsReaderView;
  const { rows, minutes, dir } = useMemo(() => {
    const shownEntry = isOwner && !isReaderView ? withHiddenFields(entry) : entry;
    const words = getEntryWords(shownEntry);
    return {
      rows: getEntryRows(shownEntry),
      minutes: getReadingMinutes(words),
      dir: getTextAttributes(`${entry.title} ${words}`).dir,
    };
  }, [entry, isOwner, isReaderView]);
  const linkedLoreById = useMemo(() => getLinkedLoreById(linkedLore, isReaderView), [linkedLore, isReaderView]);

  // Others can only open entries that are public in a public project
  const visibility = isOwner ? getVisibility(entry, entry.project) : "public";

  return (
    <article className="lore-details" aria-busy={isRefreshing}>
      <div className="lore-top">
        <p className="lore-facts">
          <span>
            <CategoryLabel value={entry.category} />
          </span>
          {isOwner && !isReaderView && (
            <span>
              <VisibilityFlag visibility={visibility} isExplained={false} />
            </span>
          )}
        </p>

        {isOwner && !isEditing && (
          <div className="lore-tools">
            {hasHiddenFields && (
              <button type="button" className="lore-reader-view" onClick={() => setWantsReaderView(!isReaderView)}>
                <Icon name="eye" />
                {isReaderView ? "Exit reader view" : "Reader view"}
              </button>
            )}
            {!isReaderView && (
              // `replace`: Back leads to the page before, not to this one, which is in editing now
              <Link ref={editLinkRef} to={`/lore/${entry.id}/edit`} replace className="btn btn-ghost">
                <Icon name="pencil" />
                Edit entry
              </Link>
            )}
          </div>
        )}
      </div>

      {isUnsaved && !isReaderView && <UnsavedNote editPath={`/lore/${entry.id}/edit`} />}
      {onBringBack && !isUnsaved && !isReaderView && <CancelledNote onBringBack={onBringBack} />}

      <EntryPicture entry={entry} />

      {/* tabIndex -1: it can take focus from code (after Try again), but isn't a Tab stop */}
      <h1 ref={headingRef} tabIndex={-1} className="lore-title" {...getTextAttributes(entry.title)}>
        {/* As empty as in the editor that's about to open */}
        {isEditing && !entry.title ? <span className="text-muted">Entry title</span> : getEntryTitle(entry)}
      </h1>

      <p className="lore-byline">
        <span>
          <CreatorLink userId={entry.author_id} profile={entry.author} />
        </span>
        <span>{folderLabel ? <WriterText text={folderLabel} /> : "Unfiled"}</span>
        {minutes > 0 && <span>{minutes} min read</span>}
      </p>

      {/* The key: Reader view starts as a reader does, with every spoiler closed */}
      {rows.length > 0 && (
        <LoreBody key={String(isReaderView)} rows={rows} dir={dir} linkedLore={linkedLoreById} />
      )}
      {rows.length === 0 && isOwner && !isReaderView && !areWordsMissing && (
        <Link to={`/lore/${entry.id}/edit`} replace state={{ begin: true }} className="lore-begin">
          Begin writing…
        </Link>
      )}

      {areWordsMissing ? (
        <div className="lore-words-loading">
          <Loader label="Loading the lore entry…" />
        </div>
      ) : (
        <LoreReactions
          entry={entry}
          visibility={visibility}
          isRefreshing={isRefreshing}
          onAppreciationChange={onAppreciationChange}
        />
      )}
    </article>
  );
}
