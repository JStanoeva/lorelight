import { describe, expect, it } from "vitest";
import { openProject } from "./projectDraft.ts";
import { NEW_PROJECT_VALUES, toProjectFormValues, toProjectPayload } from "./projectValidation.ts";

const project = toProjectPayload({ ...NEW_PROJECT_VALUES, title: "The Long Road", description: "A road." });
const before = toProjectFormValues(project);
const draft = (changes: object) => ({ before, values: { ...before, ...changes } });

describe("openProject", () => {
  it("opens the project as it is when nothing waits in the browser", () => {
    const opened = { before, values: before, isDraft: false, hasNewer: false };
    for (const content of [undefined, null, "", 7, [], {}, { values: null }, draft({})]) {
      expect(openProject(project, content)).toEqual(opened);
    }
  });

  it("brings unsaved changes back", () => {
    const opening = openProject(project, draft({ description: "A road with an end." }));
    expect(opening).toMatchObject({ before, isDraft: true, hasNewer: false });
    expect(opening.values).toEqual({ ...before, description: "A road with an end." });
  });

  it("forgets them when they've been saved after all", () => {
    const saved = { ...project, description: "A road with an end." };
    expect(openProject(saved, draft({ description: "A road with an end." })).isDraft).toBe(false);
  });

  it("follows what was changed somewhere else, except where the writer changed it too", () => {
    const newer = { ...project, genre: "fantasy", description: "Two roads." };
    const opening = openProject(newer, draft({ description: "A road with an end." }));

    expect(opening.values).toMatchObject({ genre: "fantasy", description: "A road with an end." });
    expect(opening.hasNewer).toBe(true);
    // Opened again, it still knows
    expect(openProject(newer, opening).hasNewer).toBe(true);
  });

  it("takes a new title from the sidebar", () => {
    const renamed = { ...project, title: "The Longer Road" };
    expect(openProject(renamed, draft({ title: "The Short Road" })).values.title).toBe("The Longer Road");
    expect(openProject(project, draft({ title: "The Short Road" })).values.title).toBe("The Short Road");
  });

  it("brings back a title that was written after a rename", () => {
    const renamed = { ...project, title: "The Longer Road" };
    const content = { before: { ...before, title: "The Longer Road" }, values: { ...before, title: "The Last Road" } };
    expect(openProject(renamed, content)).toMatchObject({ isDraft: true, hasNewer: false, values: { title: "The Last Road" } });
  });

  it("never makes it public, but keeps it private when that was chosen", () => {
    expect(openProject(project, draft({ is_public: true })).isDraft).toBe(false);

    const shared = { ...project, is_public: true };
    expect(openProject(shared, draft({ genre: "horror" })).values.is_public).toBe(true);
    const before = toProjectFormValues(shared);
    expect(openProject(shared, { before, values: { ...before, is_public: false } })).toMatchObject({
      isDraft: true,
      values: { is_public: false },
    });
  });

  it("ignores values it can't use", () => {
    expect(openProject(project, { before, values: { title: 7, genre: null, description: "New." } }).values).toEqual({
      ...before,
      description: "New.",
    });
  });
});
