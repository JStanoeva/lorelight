import { describe, expect, it } from "vitest";
import type { LinkedLore } from "../services/loreService.ts";
import { getNamedIds, getOlderNames, getPlacedNames, placeNames, withNamesForReaders } from "./placeNames.ts";

const IRIA = "11111111-1111-4111-8111-111111111111";
const BRIDGE = "22222222-2222-4222-8222-222222222222";
const LOST = "33333333-3333-4333-8333-333333333333";

function makeLore(id: string, title: string, isPublic: boolean): LinkedLore {
  return { id, title, category: "other", is_public: isPublic, project: { id: "p1", title: "The Long Road", is_public: true } };
}

const linkedLore = new Map([
  [IRIA, makeLore(IRIA, "Iria the traitor", false)],
  [BRIDGE, makeLore(BRIDGE, "The New Bridge", true)],
]);

const mention = (id: string, label: string) => ({ type: "mention", attrs: { kind: "lore", id, label } });
const words = (...content: object[]) => ({ type: "paragraph", content });
const doc = (...content: object[]) => ({ type: "doc", content });
const makeText = (id: string, ...content: object[]) => ({ id, type: "text", content: doc(words(...content)) });
const makeLink = (id: string, target: string, label: string) => ({ id, type: "link", target: { kind: "lore", id: target }, label });

describe("placeNames", () => {
  const rows = [
    [makeText("a", { type: "text", text: "Ask " }, mention(IRIA, "Iria"), mention(BRIDGE, "The Bridge"), mention(LOST, "Somebody"))],
    [makeLink("b", IRIA, "Iria"), makeLink("c", BRIDGE, "The Bridge")],
    [{ id: "d", type: "divider" }],
  ];

  it("gives everything its newest name on a page that nobody else reads yet", () => {
    const placed = placeNames(rows, linkedLore, true);

    expect([...getPlacedNames(placed)]).toEqual([
      [BRIDGE, "The New Bridge"],
      [IRIA, "Iria the traitor"],
      [LOST, "Somebody"],
    ]);
    expect(placed[1].map(({ label }) => label)).toEqual(["Iria the traitor", "The New Bridge"]);
    expect(placed[2]).toBe(rows[2]);
  });

  it("keeps the older names of private entries on a page that others read", () => {
    const placed = placeNames(rows, linkedLore, false);

    expect(getPlacedNames(placed).get(IRIA)).toBe("Iria");
    expect(getPlacedNames(placed).get(BRIDGE)).toBe("The New Bridge");
    expect(JSON.stringify(placed)).not.toContain("traitor");
  });

  it("reaches the cells of a table", () => {
    const cell = { type: "tableCell", content: [words(mention(IRIA, "Iria"))] };
    const table = { id: "t", type: "table", content: doc({ type: "table", content: [{ type: "tableRow", content: [cell] }] }) };

    expect(JSON.stringify(placeNames([[table]], linkedLore, true))).toContain('"label":"Iria the traitor"');
  });

  it("leaves everything as it is when no name has changed, also when an entry has lost its own", () => {
    const nameless = new Map([[IRIA, makeLore(IRIA, " ", false)]]);

    expect(placeNames(rows, new Map(), true)).toEqual(rows);
    expect(placeNames(rows, nameless, true)[0]).toBe(rows[0]);
  });

  it("doesn't mind content it doesn't know", () => {
    const strange = [[{ id: "a", type: "map", content: [null, 3, { type: "mention" }], target: "north" }]];
    expect(placeNames(strange, linkedLore, true)).toEqual(strange);
  });
});

describe("getPlacedNames", () => {
  it("takes the first name of an entry that stands there twice", () => {
    expect(getPlacedNames([[makeText("a", mention(IRIA, "Iria"), mention(IRIA, "She"))]]).get(IRIA)).toBe("Iria");
  });

  it("leaves out what only the writer sees", () => {
    const rows = [[{ ...makeLink("a", IRIA, "Iria the traitor"), hidden: true }], [makeLink("b", IRIA, "Iria")]];
    expect(getPlacedNames(rows).get(IRIA)).toBe("Iria");
  });
});

describe("withNamesForReaders", () => {
  const field = makeText("a", mention(IRIA, "Iria the quiet"), mention(LOST, "Somebody"));

  it("takes the names that readers already know from this page", () => {
    const shown = withNamesForReaders(field, { linkedLore, placedNames: new Map([[IRIA, "Iria"]]) });
    expect([...getPlacedNames([[shown]])]).toEqual([
      [LOST, "Somebody"],
      [IRIA, "Iria"],
    ]);
  });

  it("otherwise takes what its writer reads, never an older name nobody has seen", () => {
    const shown = withNamesForReaders(field, { linkedLore, placedNames: new Map() });
    expect(getPlacedNames([[shown]]).get(IRIA)).toBe("Iria the traitor");
    expect(withNamesForReaders(makeLink("b", IRIA, "Iria"), { linkedLore, placedNames: new Map() }).label).toBe("Iria the traitor");
  });

  it("gives back the same field when no name changes", () => {
    const same = makeText("a", mention(IRIA, "Iria the traitor"));
    expect(withNamesForReaders(same, { linkedLore, placedNames: new Map() })).toBe(same);
  });
});

describe("getNamedIds", () => {
  it("has each entry once, from links and mentions", () => {
    const rows = [[makeText("a", mention(IRIA, "Iria"), mention(LOST, "")), makeLink("b", IRIA, "Iria")]];
    expect(getNamedIds(rows)).toEqual([IRIA, LOST]);
  });
});

describe("getOlderNames", () => {
  it("has the names visitors go on reading, each once", () => {
    const text = makeText("a", mention(IRIA, "Iria"), mention(IRIA, "Iria"), mention(BRIDGE, "The Bridge"), mention(LOST, "Somebody"));

    expect(getOlderNames(text, linkedLore)).toEqual(["Iria"]);
    expect(getOlderNames(makeLink("b", IRIA, "The stranger"), linkedLore)).toEqual(["The stranger"]);
    expect(getOlderNames(makeLink("b", IRIA, "Iria the traitor"), linkedLore)).toEqual([]);
  });
});
