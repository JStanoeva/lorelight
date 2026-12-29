import { describe, expect, it } from "vitest";
import { isSafeLink } from "./isSafeLink.ts";

describe("isSafeLink", () => {
  it("accepts web and email addresses", () => {
    expect(isSafeLink("https://example.com/map?x=1#north")).toBe(true);
    expect(isSafeLink("http://example.com")).toBe(true);
    expect(isSafeLink("mailto:keeper@example.com")).toBe(true);
  });

  it("refuses everything that could run or read something", () => {
    for (const link of [
      "javascript:alert(1)",
      "JaVaScRiPt:alert(1)",
      " javascript:alert(1)",
      "java\nscript:alert(1)",
      "\u0001javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "vbscript:msgbox(1)",
      "file:///etc/hosts",
      "blob:https://example.com/1",
    ]) {
      expect(isSafeLink(link)).toBe(false);
    }
  });

  it("refuses what isn't a whole address", () => {
    for (const link of ["", "example.com", "/projects/1", "//example.com", "https://", null, undefined, 7, {}]) {
      expect(isSafeLink(link)).toBe(false);
    }
  });
});
