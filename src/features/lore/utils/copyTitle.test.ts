import { describe, expect, it } from "vitest";
import { getCopyTitle } from "./copyTitle.ts";

describe("getCopyTitle", () => {
  it("adds (copy), and a number when that's taken", () => {
    expect(getCopyTitle("The Old Bridge", ["The Old Bridge"])).toBe("The Old Bridge (copy)");
    expect(getCopyTitle("The Old Bridge", ["The Old Bridge (copy)"])).toBe("The Old Bridge (copy 2)");
    expect(getCopyTitle("Мост", ["Мост (copy)", "Мост (copy 2)"])).toBe("Мост (copy 3)");
  });

  it("shortens a long title to 100 characters without cutting an emoji in half", () => {
    expect(getCopyTitle("a".repeat(100), [])).toBe(`${"a".repeat(93)} (copy)`);
    expect(getCopyTitle("🌊".repeat(100), [])).toBe(`${"🌊".repeat(93)} (copy)`);
  });

  it("gives a copy of an entry without a name none either", () => {
    expect(getCopyTitle("", ["", " (copy)"])).toBe("");
  });
});
