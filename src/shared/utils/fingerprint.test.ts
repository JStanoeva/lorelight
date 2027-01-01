import { describe, expect, it } from "vitest";
import { getFingerprint } from "./fingerprint.ts";

describe("getFingerprint", () => {
  it("is the same whatever order the keys stand in, also deep inside", () => {
    const sent = { version: 1, rows: [[{ id: "a", type: "text", content: { type: "doc", text: "Bell" } }]] };
    const stored = { rows: [[{ content: { text: "Bell", type: "doc" }, type: "text", id: "a" }]], version: 1 };
    expect(getFingerprint(stored)).toBe(getFingerprint(sent));
  });

  it("leaves out what a request leaves out", () => {
    expect(getFingerprint({ id: "a", hidden: undefined })).toBe(getFingerprint({ id: "a" }));
  });

  it("differs for other words, another order of fields, and other kinds of nothing", () => {
    const values = [["a", "b"], ["b", "a"], ["ab"], "ab", null, "", [], {}, 1, "1", ["Bell"], ["Bells"], ["bell"]];
    expect(new Set(values.map(getFingerprint)).size).toBe(values.length);
  });
});
