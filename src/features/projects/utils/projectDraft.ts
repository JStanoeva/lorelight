import { getProjectChanges, toProjectFormValues } from "./projectValidation.ts";
import type { ProjectPayload, ProjectValues } from "./projectValidation.ts";

// A project that isn't saved yet, as this browser keeps it
export interface ProjectDraft {
  // As it stood when this page last followed it
  before: ProjectValues;
  values: ProjectValues;
}

// How the editor of a project begins
export interface ProjectOpening extends ProjectDraft {
  // Whether unsaved changes came back
  isDraft: boolean;
  // Something that was changed here was also changed somewhere else
  hasNewer: boolean;
}

function readValues(value: unknown, now: ProjectValues): ProjectValues {
  const saved = Object(value) as Record<string, unknown>;
  const known = Object.entries(now).filter(([name, current]) => typeof saved[name] === typeof current);
  return { ...now, ...Object.fromEntries(known.map(([name]) => [name, saved[name]])) };
}

// `content`: from the browser's storage, where anything could stand. What the writer hasn't touched
// is taken from the project as it is now. A new title is too, because the sidebar changes it at once.
export function openProject(project: ProjectPayload, content: unknown): ProjectOpening {
  const now = toProjectFormValues(project);
  const draft = Object(content) as Partial<Record<keyof ProjectDraft, unknown>>;
  const before = readValues(draft.before, now);
  const written = readValues(draft.values, now);

  const names = Object.keys(now) as (keyof ProjectValues)[];
  const isElsewhere = (name: keyof ProjectValues) => now[name] !== before[name];
  const changed = names.filter((name) => {
    if (written[name] === before[name]) return false;
    // To make it public, its writer has to choose that again
    return name === "is_public" ? !written.is_public : name !== "title" || !isElsewhere(name);
  });
  const values: ProjectValues = { ...now, ...Object.fromEntries(changed.map((name) => [name, written[name]])) };
  if (Object.keys(getProjectChanges(values, project)).length === 0) {
    return { before: now, values: now, isDraft: false, hasNewer: false };
  }

  const newer = changed.filter((name) => isElsewhere(name) && now[name] !== written[name]);
  return {
    before: { ...now, ...Object.fromEntries(newer.map((name) => [name, before[name]])) },
    values,
    isDraft: true,
    hasNewer: newer.length > 0,
  };
}
