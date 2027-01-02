import { describe, expect, it } from "vitest";
import { getProfileTab } from "./getProfileTab.ts";
import { getEmptyState, getProfileTabPath, getProfileTitle } from "./profileTabText.ts";

describe("getProfileTabPath", () => {
  it("gives the first tab the profile's own address", () => {
    expect(getProfileTabPath("42", "projects")).toBe("/profile/42");
    expect(getProfileTabPath("42", "lore")).toBe("/profile/42/lore");
  });
});

describe("getProfileTitle", () => {
  it("names the tab, except the first one", () => {
    expect(getProfileTitle(getProfileTab("projects"), "Mira")).toBe("Mira");
    expect(getProfileTitle(getProfileTab("appreciated"), "Mira")).toBe("Appreciated · Mira");
  });
});

describe("getEmptyState", () => {
  it("offers the owner a next step and tells visitors whose page it is", () => {
    const tab = getProfileTab("lore");

    expect(getEmptyState(tab, true, "Mira").action?.to).toBe("/projects");
    expect(getEmptyState(tab, false, "Mira").text).toBe("Mira hasn't shared any lore yet.");
    expect(getEmptyState(tab, false, "Mira").action).toBeNull();
  });
});
