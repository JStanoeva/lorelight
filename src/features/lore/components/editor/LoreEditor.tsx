import { useCallback, useDeferredValue, useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, SubmitEvent } from "react";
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
import { useForm } from "../../../../shared/hooks/useForm.ts";
import { useImageCheck } from "../../../../shared/hooks/useImageCheck.ts";
import { useSaveShortcut } from "../../../../shared/hooks/useSaveShortcut.ts";
import { isComposing } from "../../../../shared/utils/isComposing.ts";
import { countCharacters } from "../../../../shared/utils/validators.ts";
import { getTextAttributes } from "../../../../shared/utils/writingSystem.ts";
import { LORE_CATEGORIES } from "../../constants/categories.ts";
import { useLoreSaving } from "../../hooks/useLoreSaving.ts";
import type { LinkedLore, LoreDetails, ProjectLoreEntry } from "../../services/loreService.ts";
import { getBodyWords } from "../../utils/bodyWords.ts";
import { getLinkedLoreById } from "../../utils/linkedLore.ts";
import { getFollowedValues, getLoreChanges, toLoreFormValues } from "../../utils/loreChanges.ts";
import { getLengthError, LORE_CHARACTERS_MAX, LORE_TITLE_MAX, validateLore } from "../../utils/loreValidation.ts";
import type { LoreValues } from "../../utils/loreValidation.ts";
import { countWords, getReadingMinutes } from "../../utils/readingMinutes.ts";
import { readText } from "../../utils/readJson.ts";
import type { JsonObject } from "../../utils/readJson.ts";
import { changeFields, createField, getStoredRows, isHiddenField } from "../../utils/storedFields.ts";
import type { StoredField } from "../../utils/storedFields.ts";
import { isEffectivelyPublic } from "../../utils/visibility.ts";
import CategoryLabel from "../CategoryLabel.tsx";
import EntryPicture from "../EntryPicture.tsx";
import VisibilityFlag from "../VisibilityFlag.tsx";
import AddFieldMenu from "./AddFieldMenu.tsx";
import FieldEditor from "./FieldEditor.tsx";
import LinkDialog from "./LinkDialog.tsx";
import PictureDialog from "./PictureDialog.tsx";
import TagsEditor from "./TagsEditor.tsx";
import "../../styles/lore-details.css";
import "../../styles/lore-body.css";
import "../../styles/lore-editor.css";

const VISIBILITY_OPTIONS = [
  { value: "private", label: "Private" },
  { value: "public", label: "Public" },
];

// Null: for the cover, or for a link that isn't on the page yet
type OpenDialog = { type: "picture" | "link"; field: StoredField | null };

interface LoreEditorProps {
  entry: LoreDetails;
  linkedLore: LinkedLore[];
  // Of the entry's project. Null when they couldn't be loaded.
  projectFolders: LoreFolder[] | null;
  // The place of the project's name in the breadcrumbs
  projectSlot: HTMLElement | null;
  onSaved: (entry: ProjectLoreEntry) => Promise<void>;
}

// The page of an entry while its owner writes: the same picture and words, now editable
export default function LoreEditor({ entry, linkedLore, projectFolders, projectSlot, onSaved }: LoreEditorProps) {
  const navigate = useNavigate();
  const { pathname, state } = useLocation();
  // The words are saved over this version, whatever happens to the entry in the meantime
  const [openedEntry] = useState(entry);
  const [openedRows] = useState(() => getStoredRows(entry));
  // "Begin writing…" opens an entry without fields with its first one
  const [firstField] = useState(() => (openedRows.length === 0 && state?.begin ? createField("text") : null));

  const [rows, dispatch] = useReducer(changeFields, firstField ? [[firstField]] : openedRows);
  const fields = rows.flat();
  const hasTags = fields.some((field) => field.type === "tags");
  const { values, getShownError, handleChange, handleBlur, setValue, setValues, validateBeforeSubmit } = useForm<LoreValues>(
    toLoreFormValues(entry, openedRows),
    // Removed tags are kept, in case their field comes back, but they can't hold up a save
    (current) => validateLore(hasTags ? current : { ...current, tagsText: "" }),
  );
  const { isPending, problem, newerEntry, setProblem, save } = useLoreSaving(handleSaved);

  const [newFieldId, setNewFieldId] = useState(firstField?.id);
  const [openDialog, setOpenDialog] = useState<OpenDialog | null>(null);
  // Entries linked to since the page was loaded
  const [newLinks, setNewLinks] = useState<LinkedLore[]>([]);
  const linkedLoreById = useMemo(() => getLinkedLoreById([...linkedLore, ...newLinks], false), [linkedLore, newLinks]);
  // For screen readers: what happened to a field
  const [announcement, setAnnouncement] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const coverButtonRef = useRef<HTMLButtonElement>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  useSaveShortcut(formRef);

  const { projects } = useProjects(entry.author_id);
  const isMoving = values.project_id !== entry.project_id;
  const otherFolders = useFolders(isMoving ? values.project_id : "");
  const folders = isMoving ? otherFolders.folders : projectFolders;
  // A chosen folder that was deleted in the meantime counts as Unfiled. The one it's in can be
  // missing here when it was made in another tab.
  const isKnownFolder = folders?.some((folder) => folder.id === values.folder_id) ?? false;
  const isOwnFolder = !isMoving && values.folder_id === (entry.folder_id ?? "");
  const folderId = isKnownFolder || isOwnFolder || !folders ? values.folder_id : "";
  const loadedLabel = entry.folder?.id === folderId ? entry.folder.name : "";
  const folderLabel = isKnownFolder ? getFolderLabel(folders ?? [], folderId) : loadedLabel;
  // Until the list has arrived, the entry's own project is the only choice
  const projectChoices = projects.some(({ id }) => id === entry.project_id) ? projects : [entry.project];
  const project = projectChoices.find(({ id }) => id === values.project_id) ?? entry.project;

  // Counting a long text takes a moment, so it waits until there's nothing to draw for the writer
  const countedRows = useDeferredValue(rows);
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

  // Typing goes on where the title ends, unless there's a first field to write in
  useEffect(() => {
    const title = titleRef.current;
    if (title && !firstField) {
      title.focus({ preventScroll: true });
      title.setSelectionRange(title.value.length, title.value.length);
    }
  }, [firstField]);

  // useCallback: a field is only drawn again when it has changed itself
  const handleFieldChange = useCallback(
    (id: string, changes: JsonObject) => dispatch({ type: "change", id, changes }),
    [],
  );
  // The field that takes its place gets the focus, so the page stays where it is
  const handleRemove = useCallback((id: string, name: string, button: Element) => {
    const list = button.closest(".lore-fields");
    const getEditors = () => [...(list?.querySelectorAll<HTMLElement>(".field-editor") ?? [])];
    const index = getEditors().findIndex((editor) => editor.contains(button));
    flushSync(() => dispatch({ type: "remove", id }));

    const editors = getEditors();
    const next = editors[index] ?? editors.at(-1) ?? addButtonRef.current;
    next?.focus({ preventScroll: true });
    setAnnouncement(`Removed ${name}.`);
  }, []);
  const handleChoose = useCallback((field: StoredField) => {
    setOpenDialog({ type: field.type === "link" ? "link" : "picture", field });
  }, [setOpenDialog]);

  function addField(type: string, fieldValues?: JsonObject) {
    const field = createField(type, fieldValues);
    dispatch({ type: "add", field });
    setNewFieldId(field.id);
  }

  function handleAdd(type: string, label?: string) {
    if (type === "link") {
      setOpenDialog({ type: "link", field: null });
    } else if (type === "tags") {
      // The words come back, so hidden ones have to stay hidden
      const openedTags = openedRows.flat().find((field) => field.type === "tags");
      addField("tags", openedTags && isHiddenField(openedTags) ? { hidden: true } : undefined);
    } else {
      addField(type, label ? { label } : undefined);
    }
    // A divider has nothing to write in, so the focus stays on the button
    setAnnouncement(type === "divider" ? "Added divider." : "");
  }

  function handleLinkChoice(lore: LinkedLore) {
    const link = { target: { kind: "lore", id: lore.id }, label: lore.title };
    setNewLinks((links) => [...links, lore]);
    if (openDialog?.field) {
      handleFieldChange(openDialog.field.id, link);
    } else {
      addField("link", link);
    }
  }

  function handlePictureChoice(url: string, alt: string) {
    if (openDialog?.field) {
      handleFieldChange(openDialog.field.id, { url, alt });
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
      addField("text");
    }
  }

  // `replace`, so Back doesn't open the editor again. The writer may have followed a link while it
  // was saving.
  function showEntry() {
    if (window.location.pathname === pathname) {
      navigate(`/lore/${entry.id}`, { replace: true });
    }
  }

  async function handleSaved(saved: ProjectLoreEntry) {
    await onSaved(saved);
    showEntry();
  }

  function getChanges() {
    return getLoreChanges({ ...values, folder_id: folderId }, rows, { entry, openedEntry, openedRows });
  }

  // `base`: the version these words are written over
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

    const changes = getChanges();
    if (Object.keys(changes).length === 0) {
      showEntry();
      return;
    }

    save(changes, base);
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
  const wasPublic = isEffectivelyPublic(entry);
  const willBePublic = values.is_public && project.is_public;

  let note = "";
  if (coverStatus === "failed") {
    note = "The link to the cover doesn't open a picture.";
  } else if (isMoving && otherFolders.error) {
    note = "The folders of this project couldn't be loaded. The entry will be Unfiled there.";
  } else if (willBePublic && !wasPublic) {
    note = "Save to share this entry with everybody.";
  } else if (wasPublic && !willBePublic) {
    note = "Once you save, only you can see this entry, and it leaves other people's Constellations.";
  } else if (values.is_public && !entry.is_public) {
    note = "This entry will be public as soon as its project is.";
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
            value={values.project_id}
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

      <form ref={formRef} className="lore-details lore-editor" noValidate aria-label="Entry" onSubmit={handleSubmit}>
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
              <EditButtons isPending={isPending} onCancel={showEntry} />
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

        <div className="lore-body lore-fields" dir={dir}>
          {rows.map((row) => (
            <div
              key={row[0].id}
              className={`lore-row ${row.every((field) => field.type === "detail") ? "is-details" : ""}`}
              style={{ "--columns": `repeat(${row.length}, minmax(0, 1fr))` } as CSSProperties}
            >
              {row.map((field) => (
                <FieldEditor
                  key={field.id}
                  field={field}
                  isLocked={isPending}
                  shouldFocus={field.id === newFieldId}
                  linkedLore={linkedLoreById}
                  onChange={handleFieldChange}
                  onRemove={handleRemove}
                  onChoose={handleChoose}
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
          ))}
        </div>
        {rows.length === 0 && (
          <button type="button" className="lore-begin" onClick={() => addField("text")}>
            Start writing…
          </button>
        )}

        {/* The key: the same words are said again for another field */}
        <p role="status" className="sr-only">
          <span key={fields.length}>{announcement}</span>
        </p>
        <div className="lore-add-row">
          <AddFieldMenu
            buttonRef={addButtonRef}
            category={values.category}
            usedDetails={fields.map((field) => readText(field.label))}
            hasTags={hasTags}
            isLocked={isPending}
            onAdd={handleAdd}
          />
          <span>
            {words.toLocaleString("en-US")} {words === 1 ? "word" : "words"}
          </span>
        </div>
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
          entry={{ id: entry.id, author_id: entry.author_id, project_id: values.project_id }}
          onChoose={handleLinkChoice}
          onClose={() => setOpenDialog(null)}
        />
      )}
    </>
  );
}
