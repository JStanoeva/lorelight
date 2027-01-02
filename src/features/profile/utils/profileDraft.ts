import { getProfileChanges, toProfileFormValues, toProfilePayload } from "./profileValidation.ts";
import type { ProfilePayload, ProfileValues } from "./profileValidation.ts";

// What the profile's page has to know to go on when the profile is changed somewhere else too
export interface ProfileWork {
  // As it was saved when the page last followed it. What was changed here and somewhere else keeps
  // its older value, until the writer has chosen.
  before: ProfileValues;
  values: ProfileValues;
  // What Cancel goes back to
  start: ProfileValues;
  // On their way to the database. Until there's an answer, nobody knows whether they arrived.
  sent: Partial<ProfilePayload>[];
}

// What isn't saved yet, as this browser keeps it
export type ProfileDraft = Omit<ProfileWork, "start">;

// A profile that's being edited, until its writer presses Done or Cancel
export type ProfileSession = Pick<ProfileWork, "start" | "before">;

// How the editor of a profile begins
export interface ProfileOpening extends ProfileWork {
  isDraft: boolean;
  // Unsaved changes came back from a tab that was closed
  isRecovered: boolean;
}

const NAMES: (keyof ProfileValues)[] = ["display_name", "bio", "avatar_url", "star_color"];

// As they'd be saved: a space at the end is no difference
function isSame(name: keyof ProfileValues, some: ProfileValues, others: ProfileValues) {
  return toProfilePayload(some)[name] === toProfilePayload(others)[name];
}

// The work goes on over this version of the profile. What wasn't touched here follows it, and so
// does what stands at its beginning again. Cancel never takes back what was changed somewhere else.
export function followProfile(work: ProfileWork, profile: ProfilePayload): ProfileWork {
  const now = toProfileFormValues(profile);
  const payload = toProfilePayload(now);
  let { before, values, start } = work;

  for (const name of NAMES.filter((item) => !isSame(item, work.before, now))) {
    if (work.sent.some((changes) => changes[name] === payload[name])) {
      before = { ...before, [name]: now[name] };
      continue;
    }

    if (isSame(name, values, before) || isSame(name, values, start)) values = { ...values, [name]: now[name] };
    if (isSame(name, values, now)) before = { ...before, [name]: now[name] };
    start = { ...start, [name]: now[name] };
  }

  return { ...work, before, values, start };
}

// The same for a step that Undo or Redo can bring back. What's new on the page is new there too, so
// nobody takes back what was done somewhere else.
export function followInStep(step: ProfileValues, work: ProfileWork, profile: ProfilePayload): ProfileValues {
  const { values } = followProfile(work, profile);
  const followed = followProfile({ ...work, values: step }, profile).values;
  const news = NAMES.filter((name) => values[name] !== work.values[name]);
  return news.length > 0 ? { ...followed, ...Object.fromEntries(news.map((name) => [name, values[name]])) } : followed;
}

export function hasWordsToSave(values: ProfileValues, profile: ProfilePayload) {
  return Object.keys(getProfileChanges(values, profile)).length > 0;
}

// Whether something was changed here and somewhere else. Then nothing is saved until the writer has
// chosen.
export function isContested({ before, values }: Pick<ProfileWork, "before" | "values">, profile: ProfilePayload) {
  const now = toProfileFormValues(profile);
  return NAMES.some((name) => !isSame(name, before, now) && !isSame(name, values, now));
}

function readValues(value: unknown, now: ProfileValues): ProfileValues {
  const saved = Object(value) as Record<string, unknown>;
  const known = NAMES.filter((name) => typeof saved[name] === "string");
  return { ...now, ...Object.fromEntries(known.map((name) => [name, saved[name]])) };
}

function readDraft(content: unknown, now: ProfileValues): ProfileDraft | null {
  const draft = Object(content) as Partial<Record<keyof ProfileDraft, unknown>>;
  if (!draft.before || !draft.values) return null;

  return {
    before: readValues(draft.before, now),
    values: readValues(draft.values, now),
    sent: Array.isArray(draft.sent) ? draft.sent.map((changes) => Object(changes)) : [],
  };
}

function readSession(content: unknown, now: ProfileValues): ProfileSession | null {
  const session = Object(content) as Partial<Record<keyof ProfileSession, unknown>>;
  return session.start ? { start: readValues(session.start, now), before: readValues(session.before, now) } : null;
}

// As if the page had stayed open all the time. Both come from the browser's storage, where anything
// could stand.
export function openProfile(profile: ProfilePayload, kept: { draft?: unknown; session?: unknown } = {}): ProfileOpening {
  const now = toProfileFormValues(profile);
  const draft = readDraft(kept.draft, now);
  const session = readSession(kept.session, now);
  const sent = draft?.sent ?? [];
  const start = session ? followProfile({ ...session, values: session.before, sent }, profile).start : now;

  // It can be another tab's, so only the version it knows itself counts for it
  const work = draft && followProfile({ ...draft, start: draft.before }, profile);
  if (!work || !hasWordsToSave(work.values, profile)) {
    return { start, before: now, values: now, sent, isDraft: sent.length > 0, isRecovered: false };
  }

  return { start, before: work.before, values: work.values, sent, isDraft: true, isRecovered: session === null };
}
