import { describe, expect, it } from "vitest";
import { describePlace, getFieldKind, getFieldName } from "./fieldName.ts";

const paragraph = (text: string) => ({ type: "paragraph", ...(text && { content: [{ type: "text", text }] }) });

describe("getFieldName", () => {
  it("is the kind and the name of a detail or a link", () => {
    expect(getFieldName({ id: "1", type: "detail", label: "Age", value: "41" })).toBe("detail Age");
    expect(getFieldName({ id: "1", type: "detail", label: "" })).toBe("detail");
    expect(getFieldName({ id: "1", type: "date", label: "Born", value: "4 September 476" })).toBe("date Born");
    expect(getFieldName({ id: "1", type: "link", label: "The old bridge of the long name" })).toBe(
      "link to entry The old bridge of the long name",
    );
  });

  it("goes on with the first words of the others", () => {
    const content = { type: "doc", content: [paragraph(""), paragraph("The keeper counts the boats before dark.")] };
    expect(getFieldName({ id: "1", type: "text", content })).toBe("text The keeper counts the boats");
    expect(getFieldKind({ id: "1", type: "text", content })).toBe("text");
    expect(getFieldName({ id: "1", type: "image", alt: "A grey bell", caption: "" })).toBe("image A grey bell");
    expect(getFieldName({ id: "1", type: "quote", value: "Once more." })).toBe("quote Once more.");
  });

  it("reads the first cell of a table, and the names in it", () => {
    const mention = { type: "mention", attrs: { kind: "lore", id: "7d0a", label: "Iria" } };
    const cells = [[], [mention]].map((content) => ({ type: "tableHeader", content: [{ type: "paragraph", content }] }));
    const content = { type: "doc", content: [{ type: "table", content: [{ type: "tableRow", content: cells }] }] };
    expect(getFieldName({ id: "1", type: "table", content })).toBe("table Iria");
  });

  it("is only the kind when there are no words, or it's unknown", () => {
    expect(getFieldName({ id: "1", type: "text" })).toBe("text");
    expect(getFieldName({ id: "1", type: "divider" })).toBe("divider");
    expect(getFieldName({ id: "1", type: "map" })).toBe("field");
  });
});

describe("describePlace", () => {
  it("says the row, and the place in it when it isn't alone", () => {
    const rows = [[{ id: "a", type: "text" }], [{ id: "b", type: "detail" }, { id: "c", type: "detail" }]];
    expect(describePlace(rows, "a")).toBe("row 1 of 2");
    expect(describePlace(rows, "c")).toBe("row 2 of 2, 2 of 2 beside each other");
  });
});
