import { describe, expect, it } from "vitest";
import {
  alignField,
  divideField,
  duplicateField,
  getShares,
  insertField,
  moveField,
  placeField,
  placePicture,
  removeField,
  resizeField,
  splitField,
  styleField,
} from "./arrangeFields.ts";
import type { StoredField, StoredRow } from "./storedFields.ts";

const field = (id: string, more = {}): StoredField => ({ id, type: "detail", label: id, ...more });
const wide = (id: string, width: number, more = {}) => field(id, { cell: { width, ...more } });
const picture = (id: string, more = {}): StoredField => ({ id, type: "image", url: "https://example.com/a.png", ...more });

// "a", "b c" is a row with a, and one with b and c
const makeRows = (...rows: string[]) => rows.map((row) => row.split(" ").map((id) => field(id)));
const show = (rows: StoredRow[]) => rows.map((row) => row.map(({ id }) => id).join(" "));
const getWidths = (row: StoredRow) => row.map(({ cell }) => (cell as { width?: number } | undefined)?.width);

describe("placeField", () => {
  const rows = makeRows("a", "b c", "d e f g", "h");

  it("gives a field a row of its own above or below another one's row", () => {
    expect(show(placeField(rows, "h", "c", "above"))).toEqual(["a", "h", "b c", "d e f g"]);
    expect(show(placeField(rows, "a", "f", "below"))).toEqual(["b c", "d e f g", "a", "h"]);
    expect(show(placeField(rows, "c", "b", "above"))).toEqual(["a", "c", "b", "d e f g", "h"]);
    expect(show(placeField(rows, "c", "c", "below"))).toEqual(["a", "b", "c", "d e f g", "h"]);
  });

  it("puts a field beside another one", () => {
    expect(show(placeField(rows, "a", "h", "before"))).toEqual(["b c", "d e f g", "a h"]);
    expect(show(placeField(rows, "h", "b", "after"))).toEqual(["a", "b h c", "d e f g"]);
    expect(show(placeField(rows, "d", "c", "after"))).toEqual(["a", "b c d", "e f g", "h"]);
  });

  it("swaps two fields, in one row and between rows", () => {
    expect(show(placeField(rows, "b", "c", "swap"))).toEqual(["a", "c b", "d e f g", "h"]);
    expect(show(placeField(rows, "a", "e", "swap"))).toEqual(["e", "b c", "d a f g", "h"]);
  });

  it("gives back the same rows when nothing would change", () => {
    expect(placeField(rows, "a", "a", "above")).toBe(rows);
    expect(placeField(rows, "a", "b", "above")).toBe(rows);
    expect(placeField(rows, "h", "e", "below")).toBe(rows);
    expect(placeField(rows, "b", "c", "after")).toBe(rows);
    expect(placeField(rows, "b", "b", "swap")).toBe(rows);
    expect(placeField(rows, "nobody", "a", "above")).toBe(rows);
    expect(placeField(rows, "a", "nobody", "above")).toBe(rows);
  });

  it("never puts a fifth field into a row", () => {
    expect(placeField(rows, "a", "d", "before")).toBe(rows);
    expect(show(placeField(rows, "a", "d", "swap"))).toEqual(["d", "b c", "a e f g", "h"]);
  });

  it("moves a kind it doesn't know with everything in it", () => {
    const map = { id: "m", type: "map", places: [{ name: "Bell tower" }] };
    expect(placeField([...rows, [map]], "m", "a", "above")[0]).toEqual([map]);
  });

  it("doesn't touch the other rows", () => {
    const moved = placeField(rows, "h", "a", "above");
    expect(moved[1]).toBe(rows[0]);
    expect(moved[2]).toBe(rows[1]);
  });
});

describe("the widths of a row", () => {
  it("are equal unless every field has one", () => {
    expect(getShares([field("a"), field("b")])).toEqual([50, 50]);
    expect(getShares([wide("a", 70), field("b")])).toEqual([50, 50]);
    expect(getShares([wide("a", 60), wide("b", 20)])).toEqual([75, 25]);
  });

  it("make room for a new field, which gets an equal share", () => {
    const [row] = placeField([[wide("a", 70), wide("b", 30)], [field("c")]], "c", "b", "after");
    expect(getWidths(row)).toEqual([46.67, 20, 33.33]);
    expect(getWidths(placeField([[wide("a", 70), field("b")], [field("c")]], "c", "b", "after")[0])).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });

  it("close the gap when a field leaves, and go away with the last neighbour", () => {
    const row = [wide("a", 50), wide("b", 30, { align: "middle" }), wide("c", 20)];
    expect(getWidths(removeField([row], "a")[0])).toEqual([60, 40]);

    const [[alone]] = removeField([row.slice(0, 2)], "a");
    expect(alone).toEqual(field("b"));
  });

  it("stay with the place when fields of two rows swap, and with the field in one row", () => {
    const rows = [[wide("a", 70), wide("b", 30)], [field("c")]];
    const [between, below] = placeField(rows, "c", "a", "swap");
    expect(show([between, below])).toEqual(["c b", "a"]);
    expect(getWidths(between)).toEqual([70, 30]);
    expect(below[0]).toEqual(field("a"));
    expect(getWidths(placeField(rows, "a", "b", "swap")[0])).toEqual([30, 70]);
  });

  it("are never smaller than a word needs", () => {
    const pair = [[field("a"), field("b")]];
    expect(getWidths(resizeField(pair, "a", 60)[0])).toEqual([60, 40]);
    expect(getWidths(resizeField(pair, "a", 5)[0])).toEqual([25, 75]);
    expect(getWidths(resizeField(pair, "b", 99)[0])).toEqual([25, 75]);

    const three = [[wide("a", 60), wide("b", 20), wide("c", 20)]];
    expect(getWidths(resizeField(three, "b", 50)[0])).toEqual([30, 50, 20]);
    expect(getWidths(resizeField([makeRows("a b c d")[0]], "d", 90)[0])).toEqual([16, 16, 16, 52]);
  });

  it("aren't stored when they're equal", () => {
    expect(resizeField([[wide("a", 60), wide("b", 40)]], "a", 50)[0]).toEqual([field("a"), field("b")]);
  });
});

describe("moveField", () => {
  const rows = makeRows("a", "b c", "d e f g", "h");

  it("goes one step", () => {
    expect(show(moveField(rows, "h", "up"))).toEqual(["a", "b c", "h", "d e f g"]);
    expect(show(moveField(rows, "a", "down"))).toEqual(["b c", "a", "d e f g", "h"]);
    expect(show(moveField(rows, "c", "back"))).toEqual(["a", "c b", "d e f g", "h"]);
    expect(show(moveField(rows, "e", "forward"))).toEqual(["a", "b c", "d f e g", "h"]);
    expect(show(moveField(rows, "a", "joinBelow"))).toEqual(["a b c", "d e f g", "h"]);
    expect(show(moveField(rows, "d", "joinAbove"))).toEqual(["a", "b c d", "e f g", "h"]);
    expect(show(moveField(rows, "b", "alone"))).toEqual(["a", "b", "c", "d e f g", "h"]);
    expect(show(moveField(rows, "f", "alone"))).toEqual(["a", "b c", "d e g", "f", "h"]);
  });

  it("stops at the edges", () => {
    expect(moveField(rows, "a", "up")).toBe(rows);
    expect(moveField(rows, "h", "down")).toBe(rows);
    expect(moveField(rows, "b", "back")).toBe(rows);
    expect(moveField(rows, "c", "forward")).toBe(rows);
    expect(moveField(rows, "h", "joinAbove")).toBe(rows);
    expect(moveField(rows, "h", "alone")).toBe(rows);
  });
});

describe("insertField", () => {
  const rows = [...makeRows("a", "b c"), [{ id: "t", type: "tags" }]];
  const added = field("new");

  it("adds at the end but before the tags, at the top, and below a row", () => {
    expect(show(insertField(rows, added, { at: "end" }))).toEqual(["a", "b c", "new", "t"]);
    expect(show(insertField([], added, { at: "end" }))).toEqual(["new"]);
    expect(show(insertField(rows, added, { at: "start" }))).toEqual(["new", "a", "b c", "t"]);
    expect(show(insertField(rows, added, { at: "below", id: "c" }))).toEqual(["a", "b c", "new", "t"]);
    expect(show(insertField(rows, added, { at: "below", id: "gone" }))).toEqual(["a", "b c", "new", "t"]);
  });

  it("leaves both halves hidden when the text was hidden while the place was chosen", () => {
    const text = field("s", { type: "text", content: "first second" });
    const halves = splitField(text, ["first", "second"]);
    const rows = insertField([[{ ...text, hidden: true }]], field("new"), { at: "cursor", id: "s", halves });
    expect(rows.map(([item]) => [item.content, item.hidden])).toEqual([["first", true], [undefined, undefined], ["second", true]]);
  });

  it("goes between the two halves of a text", () => {
    const text = { id: "s", type: "spoiler", label: "Who", tone: "rose", hidden: true, content: "whole", cell: { width: 40 } };
    const halves = splitField(text, ["first", "second"]);
    const [[head, neighbour], [middle], [tail]] = insertField([[text, field("b")]], added, { at: "cursor", id: "s", halves });

    expect(head).toEqual({ ...text, id: halves[0].id, content: "first" });
    expect(neighbour.id).toBe("b");
    expect(middle).toBe(added);
    // A half of something hidden stays hidden
    expect(tail).toEqual({ id: halves[1].id, type: "spoiler", tone: "rose", hidden: true, content: "second" });
    expect(new Set(["s", head.id, tail.id]).size).toBe(3);
  });

  it("leaves nothing of a text that has no words before the cursor", () => {
    const text = { id: "s", type: "text", content: "whole" };
    const halves = divideField(text, { tail: "after" });
    const point = { at: "cursor", id: "s", halves } as const;

    const tail = { id: halves[1].id, type: "text", content: "after" };
    expect(insertField([[text], [field("c")]], added, point)).toEqual([[added], [tail], [field("c")]]);
    expect(insertField([[text, field("b")]], added, point)).toEqual([[field("b")], [added], [tail]]);
  });
});

describe("divideField", () => {
  const note = { id: "h", type: "highlight", tone: "rose", mark: "moon", hidden: true, spacing: { lines: 2 }, content: "whole" };

  it("keeps the look on both sides of the divider", () => {
    const [head, tail] = divideField(note, { head: "first", tail: "second" });
    expect(head).toEqual({ ...note, id: head?.id, content: "first" });
    expect(tail).toEqual({ ...note, id: tail.id, content: "second" });
  });

  it("goes on with an empty text when nothing follows, hidden when the field is hidden", () => {
    const [, next] = divideField(note, { head: "first" });
    expect(next).toEqual({ id: next.id, type: "text", hidden: true, spacing: { lines: 2 }, content: undefined });
  });

  it("never loses the title of a spoiler", () => {
    const spoiler = { id: "s", type: "spoiler", label: "The bell", tone: "rose", content: "whole" };
    const divide = (parts: object) => divideField(spoiler, parts).map((half) => half && { ...half, id: "" });
    const titled = { ...spoiler, id: "" };

    expect(divide({ head: "a", tail: "b" })).toEqual([{ ...titled, content: "a" }, { ...titled, content: "b", label: undefined }]);
    expect(divide({ tail: "b" })).toEqual([null, { ...titled, content: "b" }]);
    expect(divide({})).toEqual([{ ...titled, content: undefined }, { id: "", type: "text" }]);
    expect(divideField({ ...spoiler, label: " " }, {})[0]).toBeNull();
  });
});

describe("styleField", () => {
  const rows = [[wide("a", 40), field("b")], [field("c", { tone: "rose" })]];

  it("changes the look of one field, and leaves out the usual one", () => {
    expect(styleField(rows, "a", { textAlign: "center" })[0][0]).toEqual({ ...rows[0][0], textAlign: "center" });
    expect(styleField(rows, "c", { tone: undefined })[1][0]).toEqual(field("c"));
    expect(styleField(rows, "c", { tone: "blue" })[0]).toBe(rows[0]);
  });

  it("gives back the same rows when nothing would change", () => {
    expect(styleField(rows, "c", { tone: "rose" })).toBe(rows);
    expect(styleField(rows, "a", { tone: undefined })).toBe(rows);
    expect(styleField(rows, "gone", { tone: "rose" })).toBe(rows);
  });
});

describe("duplicateField", () => {
  it("puts a copy into the next row, hidden when the field is hidden", () => {
    const rows = [[wide("a", 40, { align: "bottom" }), field("b")], [field("c")]];
    const copied = duplicateField(rows, "a", "copy");
    expect(show(copied)).toEqual(["a b", "copy", "c"]);
    expect(copied[1][0]).toEqual({ ...field("a"), id: "copy" });
    expect(duplicateField([[field("a", { hidden: true })]], "a", "copy")[1][0].hidden).toBe(true);
  });

  it("never gives an entry its tags twice", () => {
    const rows = [[{ id: "t", type: "tags" }]];
    expect(duplicateField(rows, "t", "copy")).toBe(rows);
  });
});

describe("pictures", () => {
  it("get smaller with the text beside them, and keep their place at every size", () => {
    const [[small]] = resizeField([[picture("p")]], "p", 40.4);
    expect(small).toEqual(picture("p", { width: 40, side: "start" }));
    expect(resizeField([[picture("p", { width: 60, place: "center" })]], "p", 5)[0][0]).toEqual(
      picture("p", { width: 22, place: "center" }),
    );

    // Full in between, while the corner is still held
    const [[full]] = resizeField([[picture("p", { width: 60, side: "end" })]], "p", 120);
    expect(resizeField([[full]], "p", 50, "start")[0][0]).toEqual(picture("p", { width: 50, side: "end" }));
  });

  it("stand beside the text only where a line still fits", () => {
    const place = (more: object, spot: Parameters<typeof placePicture>[2]) =>
      placePicture([[picture("p", more)]], "p", spot)[0][0];

    expect(place({}, "wrapEnd")).toEqual(picture("p", { width: 42, side: "end" }));
    expect(place({ width: 70, place: "end" }, "wrapStart")).toEqual(picture("p", { width: 70, side: "start" }));
    expect(place({ width: 90, place: "end" }, "wrapStart")).toEqual(picture("p", { width: 42, side: "start" }));
    expect(place({}, "center")).toEqual(picture("p", { width: 60, place: "center" }));
    expect(place({ width: 42, side: "end" }, "end")).toEqual(picture("p", { width: 42, place: "end" }));
    expect(place({ width: 42, side: "end" }, "full")).toEqual(picture("p"));
  });

  it("leave a row with others for it", () => {
    const rows = [[field("a"), picture("p"), field("b")]];
    expect(show(placePicture(rows, "p", "wrapStart"))).toEqual(["p", "a b"]);
    expect(show(placePicture([[field("a"), picture("p")]], "p", "full"))).toEqual(["a", "p"]);
  });

  it("can be put beside a text in one go", () => {
    const text = { id: "t", type: "text" };
    const [[first], [second]] = placeField([[text], [picture("p")]], "p", "t", "wrapEnd");
    expect(first).toEqual(picture("p", { width: 42, side: "end" }));
    expect(second).toBe(text);
  });

  it("are the only fields with a size and a side", () => {
    const rows = makeRows("a");
    expect(resizeField(rows, "a", 50)).toBe(rows);
    expect(placePicture(rows, "a", "wrapStart")).toBe(rows);
  });
});

describe("alignField", () => {
  it("stores only what isn't the usual place", () => {
    const rows = [[wide("a", 40), wide("b", 60)]];
    const [[middle]] = alignField(rows, "a", "middle");
    expect(middle.cell).toEqual({ width: 40, align: "middle" });
    expect(alignField([[middle]], "a", "top")[0][0].cell).toEqual({ width: 40 });
  });
});
