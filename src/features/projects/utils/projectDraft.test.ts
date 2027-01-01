import { describe, expect, it } from "vitest";
import { followInStep, followProject, getProjectQuestion, hasWordsToSave, openProject } from "./projectDraft.ts";
import type { ProjectWork } from "./projectDraft.ts";
import { NEW_PROJECT_VALUES, toProjectFormValues, toProjectPayload } from "./projectValidation.ts";
import type { ProjectPayload, ProjectValues } from "./projectValidation.ts";

const project: ProjectPayload = {
  ...toProjectPayload({ ...NEW_PROJECT_VALUES, title: "The Long Road", description: "A road." }),
  is_public: false,
};
const before = toProjectFormValues(project);
const shared = { ...project, is_public: true };

// A page where this was changed since Edit was pressed
function work(changes: Partial<ProjectValues>, others: Partial<ProjectWork> = {}): ProjectWork {
  return { before, start: before, sent: [], ...others, values: { ...before, ...changes } };
}

describe("followProject", () => {
  it("keeps everything as it is when nothing has changed somewhere else", () => {
    const page = work({ description: "A road with an end." });
    const followed = followProject(page, project);
    expect(followed).toEqual(page);
    expect(followed.values).toBe(page.values);
  });

  it("takes what wasn't touched here, and Cancel keeps it too", () => {
    const followed = followProject(work({ description: "Mine." }), { ...project, genre: "fantasy" });
    expect(followed.values).toMatchObject({ genre: "fantasy", description: "Mine." });
    expect(followed.start).toMatchObject({ genre: "fantasy", description: "A road." });
    expect(getProjectQuestion({ ...followed, hasReaders: false }, { ...project, genre: "fantasy" })).toBe(null);
  });

  it("asks when the same thing was changed here and somewhere else", () => {
    const newer = { ...project, description: "Theirs.", format: "game" };
    const followed = followProject(work({ description: "Mine." }), newer);
    expect(followed.values).toMatchObject({ description: "Mine.", format: "game" });
    expect(getProjectQuestion({ ...followed, hasReaders: false }, newer)).toBe("newer");
    // Cancel takes back only what was changed here
    expect(followed.start.description).toBe("Theirs.");
    // Asked about it again, it's still the same
    expect(followProject(followed, newer)).toEqual(followed);
    // Written the same way by hand, there's nothing left to choose
    const values = { ...followed.values, description: "Theirs." };
    expect(getProjectQuestion({ before, values, hasReaders: false }, newer)).toBe(null);
  });

  it("doesn't ask when both changed it to the same thing, or only a space is different", () => {
    for (const description of ["Theirs.", "Theirs. ", "\n Theirs."]) {
      const newer = { ...project, description: "Theirs." };
      const followed = followProject(work({ description }), newer);
      expect(getProjectQuestion({ ...followed, hasReaders: false }, newer)).toBe(null);
    }
    const untouched = followProject(work({ description: "A road.  " }), { ...project, description: "Theirs." });
    expect(untouched.values.description).toBe("Theirs.");
  });

  it("recognises what the page has sent itself", () => {
    const page = work({ description: "A road with an end." }, { sent: [{ description: "A road with" }] });
    const arrived = { ...project, description: "A road with" };
    const followed = followProject(page, arrived);
    expect(followed.values.description).toBe("A road with an end.");
    // Cancel still goes back to before Edit
    expect(followed.start.description).toBe("A road.");
    expect(getProjectQuestion({ ...followed, hasReaders: false }, arrived)).toBe(null);
  });

  it("takes a new title from the sidebar, and asks when another one is being typed here", () => {
    const renamed = { ...project, title: "The Longer Road" };
    expect(followProject(work({ genre: "horror" }), renamed).values).toMatchObject({
      title: "The Longer Road",
      genre: "horror",
    });
    const followed = followProject(work({ title: "The Short Road" }), renamed);
    expect(followed.values.title).toBe("The Short Road");
    expect(getProjectQuestion({ ...followed, hasReaders: false }, renamed)).toBe("newer");
  });

  it("has nothing to ask about what stands at its beginning again", () => {
    const saved = { ...before, description: "Second." };
    const page = { before: saved, values: before, start: before, sent: [] };
    const newer = { ...project, description: "Theirs." };
    const followed = followProject(page, newer);
    expect([followed.values.description, followed.start.description]).toEqual(["Theirs.", "Theirs."]);
    expect(getProjectQuestion({ ...followed, hasReaders: false }, newer)).toBe(null);
  });

  it("sees a drawing and a picture link as one cover", () => {
    const newer = { ...project, cover_url: "https://example.com/theirs.png" };
    const followed = followProject(work({ cover_art: "landscape-lake" }), newer);
    expect(followed.values).toMatchObject({ cover_art: "landscape-lake", cover_url: "" });
    expect(getProjectQuestion({ ...followed, hasReaders: false }, newer)).toBe("newer");

    // Half of it is from here, and a link from somewhere else lies over it
    const both = { ...newer, cover_art: "landscape-lake" };
    const page = work({ cover_art: "landscape-lake" }, { sent: [{ cover_art: "landscape-lake" }] });
    expect(getProjectQuestion({ ...followProject(page, both), hasReaders: false }, both)).toBe("newer");
  });

  it("leaves a text alone that the database keeps with a space at its end", () => {
    const older = { ...project, description: "A road. " };
    const values = toProjectFormValues(older);
    expect(hasWordsToSave(values, older)).toBe(false);
    expect(getProjectQuestion({ before: values, values, hasReaders: false }, older)).toBe(null);
  });
});

describe("followInStep", () => {
  const renamed = { ...project, title: "The Longer Road" };

  it("has a new title in every step, so Undo doesn't take it back", () => {
    const page = work({ genre: "horror" });
    expect(followInStep(before, page, renamed)).toEqual({ ...before, title: "The Longer Road" });
    // Also in a step that had another one
    expect(followInStep({ ...before, title: "The Short Road" }, page, renamed).title).toBe("The Longer Road");
  });

  it("gives the other title back when the one typed here is undone", () => {
    const page = work({ title: "The Short Road" });
    expect(followInStep(page.values, page, renamed).title).toBe("The Short Road");
    expect(followInStep(before, page, renamed).title).toBe("The Longer Road");
  });

  it("takes a cover as a whole", () => {
    const newer = { ...project, cover_url: "https://example.com/theirs.png" };
    const step = { ...before, cover_art: "landscape-lake" };
    expect(followInStep(step, work({}), newer)).toEqual({ ...before, cover_url: newer.cover_url });
  });

  it("leaves steps alone when only what was sent from here has arrived", () => {
    const page = work({ title: "The Short Road" }, { sent: [{ title: "The Short Road" }] });
    expect(followInStep(before, page, { ...project, title: "The Short Road" })).toEqual(before);
  });
});

describe("getProjectQuestion", () => {
  it("asks before words from a private time go to readers", () => {
    const values = { ...before, description: "Nobody has read this." };
    expect(getProjectQuestion({ before, values, hasReaders: false }, shared)).toBe("public");
    expect(getProjectQuestion({ before, values, hasReaders: true }, shared)).toBe(null);
    expect(getProjectQuestion({ before, values, hasReaders: false }, project)).toBe(null);
    expect(getProjectQuestion({ before, values: before, hasReaders: false }, shared)).toBe(null);
  });
});

describe("openProject", () => {
  const draft = (changes: Partial<ProjectValues>, others: object = {}) => ({
    before,
    values: { ...before, ...changes },
    sent: [],
    hasReaders: false,
    ...others,
  });

  it("opens the project as it is when nothing waits in the browser", () => {
    for (const kept of [undefined, null, "", 7, [], {}, { values: null }, { before: 1, values: 2 }, draft({})]) {
      const opening = openProject(project, { draft: kept, session: kept });
      expect(opening).toMatchObject({ before, values: before, start: before, isDraft: false, isRecovered: false });
    }
  });

  it("brings unsaved changes back from a tab that was closed", () => {
    const opening = openProject(project, { draft: draft({ description: "A road with an end." }) });
    expect(opening).toMatchObject({ before, start: before, isDraft: true, isRecovered: true });
    expect(opening.values).toEqual({ ...before, description: "A road with an end." });
  });

  it("goes on in the same tab, and Cancel still knows the beginning", () => {
    const saved = { ...project, description: "Second." };
    const session = { start: before, before: toProjectFormValues(saved), hadReaders: false };
    const opening = openProject(saved, {
      draft: { ...draft({ description: "Third." }), before: toProjectFormValues(saved) },
      session,
    });
    expect(opening).toMatchObject({ isDraft: true, isRecovered: false });
    expect([opening.start.description, opening.values.description]).toEqual(["A road.", "Third."]);
    // Changed somewhere else since: Cancel doesn't take that back
    expect(openProject({ ...saved, genre: "horror", description: "Theirs." }, { session }).start).toMatchObject({
      genre: "horror",
      description: "Theirs.",
    });
  });

  it("forgets changes that have been saved after all", () => {
    const saved = { ...project, description: "A road with an end." };
    expect(openProject(saved, { draft: draft({ description: "A road with an end." }) }).isDraft).toBe(false);
  });

  it("remembers what never got an answer, because it can still arrive", () => {
    const sent = [{ description: "Taken back." }];
    const opening = openProject(project, { draft: draft({}, { sent }) });
    expect(opening).toMatchObject({ sent, values: before, isDraft: true, isRecovered: false });
    const followed = followProject(opening, { ...project, description: "Taken back." });
    expect(followed.values.description).toBe("A road.");
  });

  it("knows whether the beginning was ever private", () => {
    const session = { start: before, before, hadReaders: true };
    expect(openProject(shared, { session }).hadReaders).toBe(true);
    expect(openProject(project, { session }).hadReaders).toBe(false);
    expect(openProject(shared, { session: { ...session, hadReaders: false } }).hadReaders).toBe(false);
  });

  it("still asks after the tab was closed", () => {
    const newer = { ...project, description: "Two roads." };
    const opening = openProject(newer, { draft: draft({ description: "Mine." }) });
    expect(getProjectQuestion(opening, newer)).toBe("newer");
    expect(getProjectQuestion(openProject(newer, { draft: opening }), newer)).toBe("newer");
  });

  it("knows whether the words were written for readers", () => {
    const mine = { description: "Mine." };
    expect(getProjectQuestion(openProject(shared, { draft: draft(mine) }), shared)).toBe("public");
    expect(getProjectQuestion(openProject(shared, { draft: draft(mine, { hasReaders: true }) }), shared)).toBe(null);
  });

  it("reads what was kept before projects saved themselves", () => {
    const old = { before: { ...before, is_public: true }, values: { ...before, genre: "horror", is_public: true } };
    const opening = openProject(shared, { draft: old });
    expect(opening).toMatchObject({ isDraft: true, hasReaders: true, values: { genre: "horror" } });
    expect(opening.values).not.toHaveProperty("is_public");

    // Private was chosen there, and never saved
    const hiding = { ...old, values: { ...old.values, is_public: false } };
    expect(getProjectQuestion(openProject(shared, { draft: hiding }), shared)).toBe("public");
  });

  it("ignores values it can't use", () => {
    const kept = { before, values: { title: 7, genre: null, description: "New." }, sent: "no" };
    expect(openProject(project, { draft: kept }).values).toEqual({ ...before, description: "New." });
  });
});
