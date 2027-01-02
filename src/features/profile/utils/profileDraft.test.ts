import { describe, expect, it } from "vitest";
import { followInStep, followProfile, hasWordsToSave, isContested, openProfile } from "./profileDraft.ts";
import type { ProfileWork } from "./profileDraft.ts";
import { toProfileFormValues } from "./profileValidation.ts";
import type { ProfilePayload, ProfileValues } from "./profileValidation.ts";

const profile: ProfilePayload = { display_name: "Mira Vale", bio: "Rivers.", avatar_url: null, star_color: "gold" };
const before = toProfileFormValues(profile);

// A page where this was changed since Edit was pressed
function work(changes: Partial<ProfileValues>, others: Partial<ProfileWork> = {}): ProfileWork {
  return { before, start: before, sent: [], ...others, values: { ...before, ...changes } };
}

describe("followProfile", () => {
  it("keeps everything as it is when nothing has changed somewhere else", () => {
    const page = work({ bio: "Rivers and moons." });
    const followed = followProfile(page, profile);
    expect(followed).toEqual(page);
    expect(followed.values).toBe(page.values);
  });

  it("takes what wasn't touched here, and Cancel keeps it too", () => {
    const newer = { ...profile, star_color: "teal" };
    const followed = followProfile(work({ bio: "Mine." }), newer);
    expect(followed.values).toMatchObject({ star_color: "teal", bio: "Mine." });
    expect(followed.start).toMatchObject({ star_color: "teal", bio: "Rivers." });
    expect(isContested(followed, newer)).toBe(false);
  });

  it("asks when the same thing was changed here and somewhere else", () => {
    const newer = { ...profile, bio: "Theirs." };
    const followed = followProfile(work({ bio: "Mine." }), newer);
    expect(followed.values.bio).toBe("Mine.");
    expect(isContested(followed, newer)).toBe(true);
    // Cancel takes back only what was changed here
    expect(followed.start.bio).toBe("Theirs.");
    expect(followProfile(followed, newer)).toEqual(followed);
    // Written the same way by hand, there's nothing left to choose
    expect(isContested({ before, values: { ...before, bio: "Theirs. " } }, newer)).toBe(false);
  });

  it("recognises what the page has sent itself, also a bio that was taken away", () => {
    for (const bio of ["Rivers and", null]) {
      const arrived = { ...profile, bio };
      const followed = followProfile(work({ bio: "Rivers and moons." }, { sent: [{ bio }] }), arrived);
      expect(followed.values.bio).toBe("Rivers and moons.");
      expect(followed.start.bio).toBe("Rivers.");
      expect(isContested(followed, arrived)).toBe(false);
    }
  });

  it("has nothing to ask about what stands at its beginning again", () => {
    const page = { before: { ...before, bio: "Second." }, values: before, start: before, sent: [] };
    const newer = { ...profile, bio: "Theirs." };
    const followed = followProfile(page, newer);
    expect([followed.values.bio, followed.start.bio]).toEqual(["Theirs.", "Theirs."]);
    expect(isContested(followed, newer)).toBe(false);
  });
});

describe("followInStep", () => {
  const renamed = { ...profile, display_name: "Mira of the Vale" };

  it("has a new name in every step, so Undo doesn't take it back", () => {
    const page = work({ bio: "Mine." });
    expect(followInStep(before, page, renamed)).toEqual({ ...before, display_name: "Mira of the Vale" });
    expect(followInStep({ ...before, display_name: "M." }, page, renamed).display_name).toBe("Mira of the Vale");
  });

  it("leaves steps alone when only what was sent from here has arrived", () => {
    const page = work({ display_name: "M." }, { sent: [{ display_name: "M." }] });
    expect(followInStep(before, page, { ...profile, display_name: "M." })).toEqual(before);
  });
});

describe("openProfile", () => {
  const draft = { before, values: { ...before, bio: "Not saved yet." }, sent: [] };

  it("begins with what's saved", () => {
    const opening = openProfile(profile);
    expect(opening).toEqual({ before, values: before, start: before, sent: [], isDraft: false, isRecovered: false });
  });

  it("brings unsaved words back, and says so only when the page was closed in between", () => {
    expect(openProfile(profile, { draft })).toMatchObject({ values: draft.values, isDraft: true, isRecovered: true });
    const session = { start: { ...before, bio: "Before Edit." }, before };
    const opening = openProfile(profile, { draft, session });
    expect(opening).toMatchObject({ isDraft: true, isRecovered: false });
    expect(opening.start.bio).toBe("Before Edit.");
  });

  it("doesn't count what has arrived in the meantime as unsaved", () => {
    const saved = { ...profile, bio: "Not saved yet." };
    expect(openProfile(saved, { draft })).toMatchObject({ isDraft: false, isRecovered: false });
  });

  it("looks again when an answer never came", () => {
    const opening = openProfile(profile, { draft: { ...draft, values: before, sent: [{ bio: "Perhaps." }] } });
    expect(opening).toMatchObject({ values: before, isDraft: true, isRecovered: false });
  });

  it("keeps asking about words that were changed somewhere else too", () => {
    const newer = { ...profile, bio: "Theirs." };
    expect(isContested(openProfile(newer, { draft }), newer)).toBe(true);
  });

  it("ignores anything else that stands in the browser", () => {
    for (const content of [null, 7, "words", [], { values: 1 }, { before: {}, values: { bio: 3 } }]) {
      const opening = openProfile(profile, { draft: content, session: content });
      expect(opening.values).toEqual(before);
      expect(opening.start).toEqual(before);
      expect(hasWordsToSave(opening.values, profile)).toBe(false);
    }
  });
});
