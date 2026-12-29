import { describe, expect, it } from "vitest";
import type { LinkedLore } from "../services/loreService.ts";
import { getLinkedLoreById, getVisitorsNameNote, withCurrentNames } from "./linkedLore.ts";

function makeLink(changes: Partial<LinkedLore> = {}): LinkedLore {
  return {
    id: "bridge",
    title: "Old Bridge",
    category: "location",
    is_public: true,
    project: { id: "river", title: "The River", is_public: true },
    ...changes,
  };
}

const privateLink = makeLink({ id: "letter", is_public: false });
const hiddenLink = makeLink({ id: "bell", project: { id: "tower", title: "The Tower", is_public: false } });

describe("getLinkedLoreById", () => {
  it("opens for the writer whatever they can open", () => {
    expect([...getLinkedLoreById([makeLink(), privateLink, hiddenLink], false).keys()]).toEqual([
      "bridge",
      "letter",
      "bell",
    ]);
  });

  it("opens in Reader view only what everybody can open", () => {
    expect([...getLinkedLoreById([makeLink(), privateLink, hiddenLink], true).keys()]).toEqual(["bridge"]);
  });
});

describe("withCurrentNames", () => {
  it("follows a renamed entry and a renamed project", () => {
    const [renamed, elsewhere] = withCurrentNames([makeLink(), hiddenLink], { id: "river", title: "The Sea" }, [
      { id: "bridge", title: "New Bridge" },
    ]);

    expect(renamed).toMatchObject({ title: "New Bridge", project: { title: "The Sea" } });
    expect(elsewhere).toEqual(hiddenLink);
  });

  it("keeps the loaded names while the project isn't there", () => {
    expect(withCurrentNames([makeLink()], null, [])).toEqual([makeLink()]);
  });
});

describe("getVisitorsNameNote", () => {
  it("tells the writer when visitors read another name", () => {
    expect(getVisitorsNameNote(privateLink, "A letter")).toBe("Visitors read “A letter”");
  });

  it("says nothing when they read the same, or can open the entry", () => {
    expect(getVisitorsNameNote(privateLink, "Old Bridge")).toBeUndefined();
    expect(getVisitorsNameNote(makeLink(), "A bridge")).toBeUndefined();
  });
});
