import { getProjectChanges, toProjectFormValues, toProjectPayload } from "./projectValidation.ts";
import type { ProjectPayload, ProjectValues, ProjectWords } from "./projectValidation.ts";

// What a project's page has to know to go on when the project is changed somewhere else too
export interface ProjectWork {
  // As it was saved when the page last followed it. What was changed here and somewhere else keeps
  // its older value, until the writer has chosen.
  before: ProjectValues;
  values: ProjectValues;
  // What Cancel goes back to
  start: ProjectValues;
  // On their way to the database. Until there's an answer, nobody knows whether they arrived.
  sent: Partial<ProjectPayload>[];
}

// What isn't saved yet, as this browser keeps it
export interface ProjectDraft extends Omit<ProjectWork, "start"> {
  // Whether its writer knew that others can read the project
  hasReaders: boolean;
}

// A project that's being edited, until its writer presses Done or Cancel
export interface ProjectSession {
  start: ProjectValues;
  before: ProjectValues;
  // Whether others could read it when Edit was pressed, and ever since
  hadReaders: boolean;
}

// How the editor of a project begins
export interface ProjectOpening extends ProjectWork, Pick<ProjectSession, "hadReaders"> {
  hasReaders: boolean;
  isDraft: boolean;
  // Unsaved changes came back from a tab that was closed
  isRecovered: boolean;
}

// What the writer has to decide before anything else is saved. "newer": something was changed here
// and somewhere else. "public": others can read the project now, and haven't seen these words yet.
export type ProjectQuestion = "newer" | "public" | null;

// What belongs together. A picture link hides the drawing, so both are one cover.
const PARTS: (keyof ProjectValues)[][] = [["title"], ["description"], ["cover_art", "cover_url"], ["format"], ["genre"]];

// As they'd be saved: a space at the end is no difference
function isSame(part: (keyof ProjectValues)[], some: ProjectValues, others: ProjectValues) {
  const [payload, otherPayload] = [toProjectPayload(some), toProjectPayload(others)];
  return part.every((name) => payload[name] === otherPayload[name]);
}

function take(part: (keyof ProjectValues)[], values: ProjectValues, from: ProjectValues): ProjectValues {
  return { ...values, ...Object.fromEntries(part.map((name) => [name, from[name]])) };
}

// The work goes on over this version of the project. What wasn't touched here follows it, and so does
// what stands at its beginning again. Cancel never takes back what was changed somewhere else.
export function followProject(work: ProjectWork, project: ProjectWords): ProjectWork {
  const now = toProjectFormValues(project);
  const payload = toProjectPayload(now);
  let { before, values, start } = work;

  for (const part of PARTS.filter((names) => !isSame(names, work.before, now))) {
    const isOwn = work.sent.some((changes) =>
      part.every((name) => ({ ...toProjectPayload(work.before), ...changes })[name] === payload[name]),
    );
    if (isOwn) {
      before = take(part, before, now);
      continue;
    }

    if (isSame(part, values, before) || isSame(part, values, start)) values = take(part, values, now);
    if (isSame(part, values, now)) before = take(part, before, now);
    start = take(part, start, now);
  }

  return { ...work, before, values, start };
}

// The same for a step that Undo or Redo can bring back. What's new on the page is new there too, so
// nobody takes back what was done somewhere else.
export function followInStep(step: ProjectValues, work: ProjectWork, project: ProjectWords): ProjectValues {
  const { values } = followProject(work, project);
  const news = PARTS.filter((part) => part.some((name) => values[name] !== work.values[name]));
  return news.reduce(
    (followed, part) => take(part, followed, values),
    followProject({ ...work, values: step }, project).values,
  );
}

export function hasWordsToSave(values: ProjectValues, project: ProjectWords) {
  return Object.keys(getProjectChanges(values, project)).length > 0;
}

export function getProjectQuestion(
  { before, values, hasReaders }: Pick<ProjectDraft, "before" | "values" | "hasReaders">,
  project: ProjectPayload,
): ProjectQuestion {
  const now = toProjectFormValues(project);
  const isContested = (part: (keyof ProjectValues)[]) => !isSame(part, before, now) && !isSame(part, values, now);
  if (PARTS.some(isContested)) return "newer";
  return project.is_public && !hasReaders && hasWordsToSave(values, project) ? "public" : null;
}

function readValues(value: unknown, now: ProjectValues): ProjectValues {
  const saved = Object(value) as Record<string, unknown>;
  const known = Object.entries(now).filter(([name, current]) => typeof saved[name] === typeof current);
  return { ...now, ...Object.fromEntries(known.map(([name]) => [name, saved[name]])) };
}

function readProjectDraft(content: unknown, now: ProjectValues): ProjectDraft | null {
  const draft = Object(content) as Partial<Record<keyof ProjectDraft, unknown>>;
  if (!draft.before || !draft.values) return null;

  // Drafts from before projects saved themselves have it among the values, twice
  const wasPublic = [draft.before, draft.values].every((values) => (values as Partial<ProjectPayload>).is_public);

  return {
    before: readValues(draft.before, now),
    values: readValues(draft.values, now),
    sent: Array.isArray(draft.sent) ? draft.sent.map((changes) => Object(changes)) : [],
    hasReaders: (draft.hasReaders ?? wasPublic) === true,
  };
}

function readProjectSession(content: unknown, now: ProjectValues): ProjectSession | null {
  const session = Object(content) as Partial<Record<keyof ProjectSession, unknown>>;
  if (!session.start) return null;

  return {
    start: readValues(session.start, now),
    before: readValues(session.before, now),
    hadReaders: session.hadReaders === true,
  };
}

// As if the page had stayed open all the time. Both come from the browser's storage, where anything
// could stand.
export function openProject(project: ProjectPayload, kept: { draft?: unknown; session?: unknown } = {}): ProjectOpening {
  const now = toProjectFormValues(project);
  const draft = readProjectDraft(kept.draft, now);
  const session = readProjectSession(kept.session, now);
  const sent = draft?.sent ?? [];
  const start = session ? followProject({ ...session, values: session.before, sent }, project).start : now;
  const beginning = { start, hadReaders: project.is_public && (session?.hadReaders ?? true) };

  // It can be another tab's, so only the version it knows itself counts for it
  const work = draft && followProject({ ...draft, start: draft.before }, project);
  if (!draft || !work || !hasWordsToSave(work.values, project)) {
    return {
      ...beginning,
      before: now,
      values: now,
      sent,
      hasReaders: project.is_public,
      isDraft: sent.length > 0,
      isRecovered: false,
    };
  }

  return {
    ...beginning,
    before: work.before,
    values: work.values,
    sent,
    hasReaders: project.is_public && draft.hasReaders,
    isDraft: true,
    isRecovered: session === null,
  };
}
