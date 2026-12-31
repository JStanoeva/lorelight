import { useCallback, useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, SubmitEvent } from "react";
import { createPortal, flushSync } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router";
import { useFolders } from "../../../projects/hooks/useFolders.ts";
import { useProjects } from "../../../projects/hooks/useProjects.ts";
import type { LoreFolder } from "../../../projects/services/folderService.ts";
import { getFolderLabel, getFoldersInOrder } from "../../../projects/utils/projectContents.ts";
import CreatorLink from "../../../../shared/components/CreatorLink.tsx";
import EditButtons from "../../../../shared/components/EditButtons.tsx";
import ErrorMessage from "../../../../shared/components/ErrorMessage.tsx";
import Icon from "../../../../shared/components/Icon.tsx";
import InlineChoice from "../../../../shared/components/InlineChoice.tsx";
import InlineText from "../../../../shared/components/InlineText.tsx";
import { useEditDraft } from "../../../../shared/hooks/useEditDraft.ts";
import { useForm } from "../../../../shared/hooks/useForm.ts";
import { useImageCheck } from "../../../../shared/hooks/useImageCheck.ts";
import { useSaveShortcut } from "../../../../shared/hooks/useSaveShortcut.ts";
import { cleanText } from "../../../../shared/utils/cleanText.ts";
import { getDraftKey, readDraft } from "../../../../shared/utils/editDraft.ts";
import { isComposing } from "../../../../shared/utils/isComposing.ts";
import { countCharacters } from "../../../../shared/utils/validators.ts";
import { getTextAttributes } from "../../../../shared/utils/writingSystem.ts";
import { LORE_CATEGORIES } from "../../constants/categories.ts";
import { useFieldDragging } from "../../hooks/useFieldDragging.ts";
import { useFieldEditing } from "../../hooks/useFieldEditing.ts";
import { useLoreNames } from "../../hooks/useLoreNames.ts";
import { useLoreSaving } from "../../hooks/useLoreSaving.ts";
import type { LinkedLore, LoreDetails, ProjectLoreEntry } from "../../services/loreService.ts";
import { getShares, withKeys } from "../../utils/arrangeFields.ts";
import type { InsertPoint } from "../../utils/arrangeFields.ts";
import { getBodyWords } from "../../utils/bodyWords.ts";
import { getEntryTitle } from "../../utils/entryTitle.ts";
import { readFieldLayout } from "../../utils/loreBody.ts";
import { getFollowedValues, getLoreChanges, toLoreFormValues } from "../../utils/loreChanges.ts";
import { openEntry } from "../../utils/loreDraft.ts";
import type { LoreDraft } from "../../utils/loreDraft.ts";
import { getLengthError, LORE_CHARACTERS_MAX, LORE_TITLE_MAX, validateLore } from "../../utils/loreValidation.ts";
import type { LoreValues } from "../../utils/loreValidation.ts";
import { getPlacedNames, withNamesForReaders } from "../../utils/placeNames.ts";
import { countWords, getReadingMinutes } from "../../utils/readingMinutes.ts";
import { readText } from "../../utils/readJson.ts";
import type { JsonObject } from "../../utils/readJson.ts";
import { getRowLayout } from "../../utils/rowLayout.ts";
import { createField, getNewlyHidden, getStoredRows, isHiddenField } from "../../utils/storedFields.ts";
import type { StoredField } from "../../utils/storedFields.ts";
import { formatStoryDate, readStoryDate } from "../../utils/storyDate.ts";
import { createTableContent } from "../../utils/tableEditor.ts";
import { createTextEditors } from "../../utils/textEditors.ts";
import { isEffectivelyPublic } from "../../utils/visibility.ts";
import CategoryLabel from "../CategoryLabel.tsx";
import EntryPicture from "../EntryPicture.tsx";
import VisibilityFlag from "../VisibilityFlag.tsx";
import AddFieldMenu from "./AddFieldMenu.tsx";
import FieldDropMark from "./FieldDropMark.tsx";
import FieldEditor from "./FieldEditor.tsx";
import type { ArrangedField } from "./FieldEditor.tsx";
import FieldMenu from "./FieldMenu.tsx";
import InsertButton from "./InsertButton.tsx";
import LinkDialog from "./LinkDialog.tsx";
import PictureDialog from "./PictureDialog.tsx";
import TagsEditor from "./TagsEditor.tsx";
import WebLinkDialog from "./WebLinkDialog.tsx";
import type { EditedLink } from "./WebLinkDialog.tsx";
import "../../styles/lore-details.css";
import "../../styles/lore-body.css";
import "../../styles/lore-editor.css";
import "../../styles/field-tools.css";
import "../../styles/calendar.css";
import "../../styles/format-toolbar.css";
import "../../styles/mentions.css";
import "../../styles/table-editor.css";

const VISIBILITY_OPTIONS = [
  { value: "private", label: "Private" },
  { value: "public", label: "Public" },
];

// Null: for the cover, or for a link that isn't on the page yet
type OpenDialog = { type: "picture" | "link"; field: StoredField | null };

// Where the next field goes, and the button its menu opens from
interface InsertPlace {
  point: InsertPoint;
  anchorName: string;
}

const AT_END: InsertPlace = { point: { at: "end" }, anchorName: "--add-field" };
const IN_GAP = "--insert-field";

interface LoreEditorProps {
  entry: LoreDetails;
  linkedLore: LinkedLore[];
  // Of the entry's project. Null when they couldn't be loaded.
  projectFolders: LoreFolder[] | null;
  projectEntries: ProjectLoreEntry[];
  // The place of the project's name in the breadcrumbs
  projectSlot: HTMLElement | null;
  onSaved: (entry: ProjectLoreEntry) => Promise<void>;
}

// The page of an entry while its owner writes: the same picture and words, now editable
export default function LoreEditor(props: LoreEditorProps) {
  const { entry, linkedLore, projectFolders, projectEntries, projectSlot, onSaved } = props;
  const navigate = useNavigate();
  const { pathname, state } = useLocation();
  const draftKey = getDraftKey(entry.author_id, "lore", entry.id);
  const [opening] = useState(() => openEntry(entry, readDraft(draftKey)?.content, Boolean(state?.begin)));
  // The words are saved over this version, whatever happens to the entry in the meantime
  const { openedEntry, openedRows, firstField } = opening;

  const [textEditors] = useState(createTextEditors);
  useEffect(() => {
    textEditors.stayOpen();
    return () => textEditors.close();
  }, [textEditors]);

  const formRef = useRef<HTMLFormElement>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const { isPending, problem, newerEntry, setProblem, save } = useLoreSaving({
    openedNewerEntry: opening.newerEntry,
    onSaved: handleSaved,
    onNewer: handleNewer,
  });
  const { rows, versions, origins, newFieldId, isUndoStopped, announcement, ...editing } = useFieldEditing({
    start: opening.history,
    firstFieldId: firstField?.id,
    isLocked: isPending,
    formRef,
    addButtonRef,
  });
  const fields = rows.flat();
  const lastDate = fields.flatMap(({ type, date }) => (type === "date" && readStoryDate(date)) || []).at(-1);
  const tagsField = fields.find((field) => field.type === "tags");
  const hasTags = tagsField !== undefined;
  // Removed tags keep their words, so hidden ones have to come back hidden
  const [hidesTags, setHidesTags] = useState(opening.hidesTags);
  if (tagsField && isHiddenField(tagsField) !== hidesTags) {
    setHidesTags(!hidesTags);
  }
  const { values, getShownError, handleChange, handleBlur, setValue, setValues, validateBeforeSubmit } = useForm<LoreValues>(
    opening.values,
    // Removed tags are kept, in case their field comes back, but they can't hold up a save
    (current) => validateLore(hasTags ? current : { ...current, tagsText: "" }),
  );

  const [openDialog, setOpenDialog] = useState<OpenDialog | null>(null);
  // To another site, from words of a text
  const [webLink, setWebLink] = useState<EditedLink | null>(null);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const coverButtonRef = useRef<HTMLButtonElement>(null);
  useSaveShortcut(formRef);

  const { projects } = useProjects(entry.author_id);
  // Until the list has arrived, the entry's own project is the only choice
  const projectChoices = projects.some(({ id }) => id === entry.project_id) ? projects : [entry.project];
  const chosenProject = projectChoices.find(({ id }) => id === values.project_id);
  const project = chosenProject ?? entry.project;
  // The project chosen in a draft can be gone. Then the entry stays where it is.
  const chosenFolderId = chosenProject ? values.folder_id : (entry.folder_id ?? "");
  const isMoving = project.id !== entry.project_id;
  const otherFolders = useFolders(isMoving ? project.id : "");
  const folders = isMoving ? otherFolders.folders : projectFolders;
  // A chosen folder that was deleted in the meantime counts as Unfiled. The one it's in can be
  // missing here when it was made in another tab.
  const isKnownFolder = folders?.some((folder) => folder.id === chosenFolderId) ?? false;
  const isOwnFolder = !isMoving && chosenFolderId === (entry.folder_id ?? "");
  const folderId = isKnownFolder || isOwnFolder || !folders ? chosenFolderId : "";
  const loadedLabel = entry.folder?.id === folderId ? entry.folder.name : "";
  const folderLabel = isKnownFolder ? getFolderLabel(folders ?? [], folderId) : loadedLabel;
  const wasPublic = isEffectivelyPublic(entry);
  const willBePublic = values.is_public && project.is_public;

  // Counting a long text takes a moment, so it waits until there's nothing to draw for the writer
  const countedRows = useDeferredValue(rows);
  const { names, addLinks } = useLoreNames({
    entry,
    openedRows,
    rows: countedRows,
    linkedLore,
    project,
    projectEntries,
    keepsNames: wasPublic && willBePublic,
  });
  const { text, words, characters, minutes } = useMemo(() => {
    const bodyWords = getBodyWords({ rows: countedRows });
    return {
      text: bodyWords,
      words: countWords(bodyWords),
      characters: countCharacters(bodyWords),
      minutes: getReadingMinutes(bodyWords),
    };
  }, [countedRows]);
  const dir = useMemo(() => getTextAttributes(`${values.title} ${text}`).dir, [values.title, text]);

  // Changed in the sidebar meanwhile: this page follows
  const [knownEntry, setKnownEntry] = useState(entry);
  if (entry !== knownEntry) {
    setKnownEntry(entry);
    setValues((current) => ({
      ...current,
      ...getFollowedValues(current, toLoreFormValues(knownEntry, openedRows), toLoreFormValues(entry, openedRows)),
    }));
  }

  const known = useMemo(() => toLoreFormValues(knownEntry, openedRows), [knownEntry, openedRows]);
  const draft: LoreDraft = useMemo(
    () => ({ openedEntry, openedRows, rows, values, known, origins, hidesTags }),
    [openedEntry, openedRows, rows, values, known, origins, hidesTags],
  );
  const { isKept, closeDraft } = useEditDraft({
    key: draftKey,
    title: getEntryTitle({ id: entry.id, title: values.title.trim() || entry.title }),
    content: draft,
    // Public is chosen anew. A chosen project can still be on its way.
    hasChanges: () =>
      !chosenProject ||
      Object.entries(getChanges(openedEntry)).some(([name, value]) => name !== "is_public" || !value),
    isOutdated: !opening.isDraft,
  });

  // Typing goes on where the title ends, unless there's a first field to write in
  useEffect(() => {
    const title = titleRef.current;
    if (title && !firstField) {
      title.focus({ preventScroll: true });
      title.setSelectionRange(title.value.length, title.value.length);
    }
  }, [firstField]);

  // The menu of one field, and the menu for a new one
  const [arranged, setArranged] = useState<ArrangedField | null>(null);
  if (arranged && !fields.some(({ id }) => id === arranged.id)) {
    setArranged(null);
  }
  const [insertPlace, setInsertPlace] = useState(AT_END);
  const arrangeMenuRef = useRef<HTMLDivElement>(null);
  const addMenuRef = useRef<HTMLDivElement>(null);
  const addMenuId = useId();
  const framesRef = useRef<HTMLDivElement>(null);
  const isRtl = dir === "rtl";
  const { draggedId, drop, handlers: dragHandlers } = useFieldDragging({
    frameRef: framesRef,
    rows,
    isRtl,
    isLocked: isPending,
    onDrop: (id, anchorId, place) => editing.arrange({ type: "place", id, anchorId, place }),
  });

  const handleArrange = useCallback((field: ArrangedField | null) => {
    if (field) {
      flushSync(() => setArranged(field));
      arrangeMenuRef.current?.showPopover({ source: field.source });
    } else {
      arrangeMenuRef.current?.hidePopover();
    }
  }, []);
  const handleChoose = useCallback((field: StoredField) => {
    setOpenDialog({ type: field.type === "link" ? "link" : "picture", field });
  }, [setOpenDialog]);

  // Inside of something hidden the new field is hidden too
  const isHiddenPlace = insertPlace.point.at === "cursor" && isHiddenField(insertPlace.point.halves[1]);

  function addField(type: string, fieldValues?: JsonObject) {
    editing.add(createField(type, { ...fieldValues, ...(isHiddenPlace && { hidden: true }) }), insertPlace.point);
  }

  function openAddMenu(point: InsertPoint) {
    if (arranged) {
      setInsertPlace({ point, anchorName: arranged.anchorName });
      addMenuRef.current?.showPopover({ source: arranged.source });
    }
  }

  function handleAdd(type: string, label?: string) {
    if (type === "link") {
      setOpenDialog({ type: "link", field: null });
    } else if (type === "tags") {
      addField("tags", hidesTags ? { hidden: true } : undefined);
    } else if (type === "table") {
      addField("table", { content: createTableContent() });
    } else {
      addField(type, label ? { label } : undefined);
    }
  }

  function handleHide(field: StoredField) {
    if (isHiddenField(field)) {
      const shown = withNamesForReaders(withKeys(field, { hidden: undefined }), names);
      editing.setAudience({ type: "show", field: shown }, shown);
    } else {
      editing.setAudience({ type: "hide", id: field.id }, field);
    }
  }

  function handleLinkChoice(lore: LinkedLore) {
    // Visitors go on reading the name this page already has for a private entry
    const link = { target: { kind: "lore", id: lore.id }, label: names.placedNames.get(lore.id) || lore.title };
    addLinks([lore]);
    if (openDialog?.field) {
      editing.change(openDialog.field.id, link);
    } else {
      addField("link", link);
    }
  }

  function handlePictureChoice(url: string, alt: string) {
    if (openDialog?.field) {
      editing.change(openDialog.field.id, { url, alt });
    } else {
      changeCover(url, false);
    }
  }

  // The pressed button can be gone afterwards, so the one that opens the dialog gets the focus
  function changeCover(imageUrl: string, hidesCover: boolean) {
    flushSync(() => {
      setValue("image_url", imageUrl);
      setValue("hides_cover", hidesCover);
    });
    coverButtonRef.current?.focus();
  }

  function handleWebLinkClosed() {
    setWebLink(null);
    webLink?.onClosed();
  }

  function handlePictureClose() {
    setOpenDialog(null);
    if (!openDialog?.field) {
      coverButtonRef.current?.focus();
    }
  }

  // Enter ends the title, and goes on with the first field there is to write in
  function handleTitleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || isComposing(event) || isPending) {
      return;
    }

    const next = event.currentTarget.form?.querySelector<HTMLElement>(
      ".lore-fields :is(textarea, [contenteditable='true'])",
    );
    if (next) {
      next.focus();
    } else {
      editing.add(createField("text"), AT_END.point);
    }
  }

  function handleInput(target: EventTarget) {
    if (target instanceof HTMLTextAreaElement) {
      editing.markTyped(target.name === "tagsText" ? target.value : undefined);
    }
  }

  // `replace`, so Back doesn't open the editor again. The writer may have followed a link while it
  // was saving.
  function showEntry() {
    if (window.location.pathname === pathname) {
      navigate(`/lore/${entry.id}`, { replace: true });
    }
  }

  function closeEditor() {
    closeDraft();
    showEntry();
  }

  async function handleSaved(saved: ProjectLoreEntry) {
    closeDraft();
    await onSaved(saved);
    showEntry();
  }

  // What was hidden in another tab stays hidden when these words are saved over it
  const [hasNewlyHidden, setHasNewlyHidden] = useState(opening.hasNewlyHidden);
  function handleNewer(newer: LoreDetails, base: LoreDetails) {
    const newlyHidden = getNewlyHidden(base === openedEntry ? openedRows : getStoredRows(base), getStoredRows(newer));
    editing.hideAll(newlyHidden);
    setHidesTags((hidden) => hidden || newlyHidden.some(({ type }) => type === "tags"));
    setHasNewlyHidden(newlyHidden.length > 0);
  }

  // `base`: the version these words are written over. Another tab may have published it meanwhile,
  // and what isn't changed here stays that way.
  function getChanges(base: LoreDetails) {
    const isPublic = values.is_public === entry.is_public ? base.is_public : values.is_public;
    const staysPublic = isEffectivelyPublic({ is_public: isPublic, project: isMoving ? project : base.project });
    // The entry can mention itself
    const itself = { id: entry.id, title: cleanText(values.title), category: values.category, is_public: isPublic, project };
    // Tags belong to the words, so they're compared with the ones of that version
    const versions = { entry: { ...entry, tags: base.tags }, openedEntry, openedRows };
    const isRead = wasPublic || isEffectivelyPublic(base);
    return getLoreChanges({ ...values, project_id: project.id, folder_id: folderId }, rows, versions, {
      linkedLore: new Map(names.linkedLore).set(entry.id, itself),
      wasPublic: isRead,
      willBePublic: willBePublic || staysPublic,
      placedNames: isRead && !isEffectivelyPublic(openedEntry) ? getPlacedNames(getStoredRows(base)) : undefined,
    });
  }

  function trySave(form: HTMLFormElement, base: LoreDetails) {
    if (isPending) {
      return;
    }

    if (!validateBeforeSubmit(form)) {
      form.querySelector(".field-error")?.scrollIntoView({ block: "nearest" });
      return;
    }

    const longLine = form.querySelector<HTMLElement>(".lore-fields [aria-invalid='true']");
    if (longLine) {
      longLine.blur();
      longLine.focus();
      return;
    }

    const lengthError = getLengthError(rows);
    if (lengthError) {
      // Taken away first, so a screen reader says it every time
      flushSync(() => setProblem(""));
      setProblem(lengthError);
      return;
    }

    if (Object.keys(getChanges(base)).length === 0) {
      closeEditor();
      return;
    }

    // Closing gives the focus back. Nothing can be arranged while it's saving.
    form.querySelectorAll<HTMLElement>(".field-menu:popover-open").forEach((menu) => menu.hidePopover());
    save(getChanges, base);
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    trySave(event.currentTarget, openedEntry);
  }

  // The message goes away with its button, so the focus moves to Save
  function handleSaveMine() {
    const form = formRef.current;
    form?.querySelector<HTMLElement>("[type='submit']")?.focus({ preventScroll: true });
    if (form && newerEntry) {
      trySave(form, newerEntry);
    }
  }

  const coverStatus = useImageCheck(values.image_url || null);
  const hasPicture = !values.hides_cover || (values.image_url !== "" && coverStatus !== "failed");

  let note = "";
  if (isUndoStopped) {
    note = "Undo stops here, because the next step would take away words you wrote since.";
  } else if (!isKept) {
    note = "This browser has no room to keep unsaved words. Please save before you leave.";
  } else if (coverStatus === "failed") {
    note = "The link to the cover doesn't open a picture.";
  } else if (isMoving && otherFolders.error) {
    note = "The folders of this project couldn't be loaded. The entry will be Unfiled there.";
  } else if (willBePublic && !wasPublic) {
    note = "Save to share this entry with everybody.";
  } else if (wasPublic && !willBePublic) {
    note = "Once you save, only you can see this entry, and it leaves other people's Constellations.";
  } else if (values.is_public && !entry.is_public) {
    note = "This entry will be public as soon as its project is.";
  } else if (opening.isDraft) {
    note = "Your unsaved changes are back.";
  }

  const restoreButton = (
    <button
      type="button"
      aria-label="Restore category cover"
      title="Restore category cover"
      disabled={isPending}
      onClick={() => changeCover("", false)}
    >
      <Icon name="arrowLeft" size={17} />
    </button>
  );

  return (
    <>
      {projectSlot &&
        createPortal(
          <InlineChoice
            label="Project"
            value={project.id}
            options={projectChoices.map(({ id, title, is_public }) => ({
              value: id,
              label: is_public ? `${title} · Public` : title,
            }))}
            disabled={isPending}
            onChange={(event) => {
              setValue("project_id", event.target.value);
              setValue("folder_id", event.target.value === entry.project_id ? (entry.folder_id ?? "") : "");
            }}
          >
            <span {...getTextAttributes(project.title)}>{project.title}</span>
          </InlineChoice>,
          projectSlot,
        )}

      <form
        ref={formRef}
        className="lore-details lore-editor"
        noValidate
        aria-label="Entry"
        onInput={(event) => handleInput(event.target)}
        onSubmit={handleSubmit}
      >
        <div className="lore-bar">
          <div className="lore-top">
            <div className="lore-facts">
              <span>
                <InlineChoice
                  label="Category"
                  name="category"
                  value={values.category}
                  options={LORE_CATEGORIES}
                  disabled={isPending}
                  onChange={handleChange}
                >
                  <CategoryLabel value={values.category} />
                </InlineChoice>
              </span>
              <span>
                <InlineChoice
                  label="Visibility"
                  value={values.is_public ? "public" : "private"}
                  options={VISIBILITY_OPTIONS}
                  disabled={isPending}
                  onChange={(event) => setValue("is_public", event.target.value === "public")}
                >
                  <VisibilityFlag visibility={values.is_public ? "public" : "private"} />
                </InlineChoice>
              </span>
              {characters > LORE_CHARACTERS_MAX * 0.9 && (
                <span className={characters > LORE_CHARACTERS_MAX ? "text-danger" : undefined}>
                  {characters.toLocaleString("en-US")} / {LORE_CHARACTERS_MAX.toLocaleString("en-US")} characters
                </span>
              )}
            </div>
            <div className="lore-tools">
              {!hasPicture && (
                <div className="lore-cover-tools">
                  <button
                    ref={coverButtonRef}
                    type="button"
                    aria-haspopup="dialog"
                    disabled={isPending}
                    onClick={() => setOpenDialog({ type: "picture", field: null })}
                  >
                    <Icon name="photo" size={17} />
                    Add cover
                  </button>
                  {restoreButton}
                </div>
              )}
              <EditButtons isPending={isPending} onCancel={closeEditor} />
            </div>
          </div>

          {/* Always rendered, so screen readers notice when its text changes */}
          <p role="status" className="lore-note">
            {note}
          </p>
          {problem && (
            <div>
              <ErrorMessage message={problem} />
            </div>
          )}
          {newerEntry && (
            <div role="alert" className="alert-error">
              <p>
                This entry was changed somewhere else while you were writing, maybe in another tab. Nothing has been
                saved over it, and your words are still here.
                {hasNewlyHidden && " What was hidden there is marked “Only me” here now, too."}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-4">
                <button type="button" className="btn btn-ghost" onClick={handleSaveMine}>
                  Save mine instead
                </button>
                <Link to={`/lore/${entry.id}`} target="_blank">
                  Show the other version
                </Link>
              </div>
            </div>
          )}
        </div>

        {hasPicture && (
          <EntryPicture entry={{ ...values, image_url: values.image_url || null }}>
            <div className="lore-picture-tools">
              <button
                ref={coverButtonRef}
                type="button"
                aria-haspopup="dialog"
                disabled={isPending}
                onClick={() => setOpenDialog({ type: "picture", field: null })}
              >
                <Icon name="photo" size={17} />
                Change cover
              </button>
              {values.image_url ? (
                restoreButton
              ) : (
                <button
                  type="button"
                  aria-label="Remove cover"
                  title="Remove cover"
                  disabled={isPending}
                  onClick={() => changeCover("", true)}
                >
                  <Icon name="close" size={17} />
                </button>
              )}
            </div>
          </EntryPicture>
        )}

        <InlineText
          as="h1"
          className="lore-title"
          ref={titleRef}
          label="Title"
          name="title"
          value={values.title}
          limit={LORE_TITLE_MAX}
          isOneLine
          placeholder="Entry title"
          readOnly={isPending}
          autoComplete="off"
          spellCheck={false}
          onChange={handleChange}
          onBlur={handleBlur}
          onKeyDown={handleTitleKeyDown}
          error={getShownError("title")}
        />

        <div className="lore-byline">
          <span>
            <CreatorLink userId={entry.author_id} profile={entry.author} />
          </span>
          <span>
            <InlineChoice
              label="Folder"
              name="folder_id"
              value={folderId}
              options={[
                { value: "", label: "Unfiled" },
                ...getFoldersInOrder(folders ?? []).map(({ id }) => ({
                  value: id,
                  label: getFolderLabel(folders ?? [], id),
                })),
              ]}
              disabled={isPending || !folders}
              onChange={handleChange}
            >
              <span {...getTextAttributes(folderLabel)}>{folderLabel || "Unfiled"}</span>
            </InlineChoice>
          </span>
          {minutes > 0 && <span>{minutes} min read</span>}
        </div>

        <div ref={framesRef} className={`field-frame ${draggedId ? "is-dragging" : ""}`} {...dragHandlers}>
          <div className="lore-body lore-fields" dir={dir}>
            {rows.map((row, rowIndex) => {
              const { style, flow, isText, isDetails } = getRowLayout(row.map(readFieldLayout));
              const shares = getShares(row);

              return (
                <div
                  key={row[0].id}
                  className={`lore-row ${isText ? "is-text" : ""} ${isDetails ? "is-details" : ""}`}
                  data-flow={flow}
                  style={style}
                >
                  {row.map((field, index) => (
                    <FieldEditor
                      key={`${field.id} ${versions[field.id] ?? 0}`}
                      field={field}
                      editors={textEditors}
                      share={shares[index]}
                      isRtl={isRtl}
                      isMenuOpen={field.id === arranged?.id}
                      isDragged={field.id === draggedId}
                      isLocked={isPending}
                      shouldFocus={field.id === newFieldId}
                      isUnderDivider={row.length === 1 && rows[rowIndex - 1]?.at(-1)?.type === "divider"}
                      names={names}
                      lastDate={lastDate ? formatStoryDate(lastDate) : ""}
                      onChange={editing.change}
                      onReplace={editing.replace}
                      onRemove={editing.remove}
                      onArrange={handleArrange}
                      onResize={editing.adjust}
                      onChoose={handleChoose}
                      onEditLink={setWebLink}
                      onInsert={editing.add}
                    >
                      {field.type === "tags" && (
                        <TagsEditor
                          value={values.tagsText}
                          error={getShownError("tagsText")}
                          isLocked={isPending}
                          onChange={handleChange}
                          onBlur={handleBlur}
                        />
                      )}
                    </FieldEditor>
                  ))}
                </div>
              );
            })}
          </div>
          {!isPending && !draggedId && (
            <InsertButton
              frameRef={framesRef}
              rows={rows}
              menuId={addMenuId}
              anchorName={IN_GAP}
              onPress={(point) => setInsertPlace({ point, anchorName: IN_GAP })}
            />
          )}
          {drop && <FieldDropMark drop={drop} rows={rows} />}
        </div>
        {rows.length === 0 && (
          <button type="button" className="lore-begin" onClick={() => editing.add(createField("text"), AT_END.point)}>
            Start writing…
          </button>
        )}

        <p role="status" className="sr-only">
          <span key={announcement.count}>{announcement.text}</span>
        </p>
        <div className="lore-add-row">
          <button
            ref={addButtonRef}
            type="button"
            className="lore-add"
            style={{ anchorName: AT_END.anchorName }}
            popoverTarget={addMenuId}
            disabled={isPending}
            onClick={() => setInsertPlace(AT_END)}
          >
            <Icon name="plus" size={17} />
            Add field
          </button>
          <span>
            {words.toLocaleString("en-US")} {words === 1 ? "word" : "words"}
          </span>
        </div>

        <AddFieldMenu
          ref={addMenuRef}
          id={addMenuId}
          anchorName={insertPlace.anchorName}
          category={values.category}
          usedDetails={fields.map((field) => readText(field.label))}
          // Tags belong to the whole entry, so hidden ones don't begin in the middle of a text
          canAddTags={!hasTags && !isHiddenPlace}
          onAdd={handleAdd}
        />
        {arranged && (
          <FieldMenu
            key={arranged.id}
            ref={arrangeMenuRef}
            rows={rows}
            {...arranged}
            isRtl={isRtl}
            onArrange={editing.arrange}
            onAdjust={editing.adjust}
            onHide={handleHide}
            onInsert={openAddMenu}
            onClosed={() => setArranged((current) => (current?.id === arranged.id ? null : current))}
          />
        )}
      </form>

      {/* Outside the form, because they have forms of their own */}
      {openDialog?.type === "picture" && (
        <PictureDialog
          title={openDialog.field ? "Choose image" : "Change cover"}
          url={openDialog.field ? readText(openDialog.field.url) : values.image_url}
          description={openDialog.field ? readText(openDialog.field.alt) : undefined}
          onChoose={handlePictureChoice}
          onClose={handlePictureClose}
        />
      )}
      {openDialog?.type === "link" && (
        <LinkDialog
          entry={{ id: entry.id, author_id: entry.author_id, project_id: project.id }}
          onChoose={handleLinkChoice}
          onClose={() => setOpenDialog(null)}
        />
      )}
      {webLink && <WebLinkDialog {...webLink} onClosed={handleWebLinkClosed} />}
    </>
  );
}
