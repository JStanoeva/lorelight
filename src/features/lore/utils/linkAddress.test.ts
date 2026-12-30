import { describe, expect, it } from "vitest";
import { canBecomeLink, isAllowedAddress, toFullAddress } from "./linkAddress.ts";

const REFUSED = [
  "javascript:alert(1)",
  "JaVaScRiPt:alert(1)",
  "\u0001javascript:alert(1)",
  "data:text/html,a",
  "ftp://example.com/a",
  "tel:123",
  "localhost:3000",
  "mira:secret@example.com",
  "https://example.com:99999/x",
  "http://256.1.1.1/",
  "mailto:",
  "mailto:mira",
  "//example.com",
  "/lore/1",
  "",
  "a b.c",
];

describe("isAllowedAddress", () => {
  it("takes web addresses, with or without their protocol", () => {
    expect(isAllowedAddress("https://example.com/bell")).toBe(true);
    expect(isAllowedAddress("example.com/bell")).toBe(true);
    expect(isAllowedAddress("example.com:8080/bell")).toBe(true);
  });

  it("refuses everything else", () => {
    for (const address of REFUSED) {
      expect(isAllowedAddress(address)).toBe(false);
    }
  });
});

describe("canBecomeLink", () => {
  it("refuses addresses that are too long", () => {
    expect(canBecomeLink(`https://example.com/${"a".repeat(2028)}`)).toBe(true);
    expect(canBecomeLink(`https://example.com/${"a".repeat(2029)}`)).toBe(false);
  });
});

describe("toFullAddress", () => {
  it("adds what's missing in front of a web or an email address", () => {
    expect(toFullAddress(" https://example.com/bell ")).toBe("https://example.com/bell");
    expect(toFullAddress("example.com/bell?a=b@c.d")).toBe("https://example.com/bell?a=b@c.d");
    expect(toFullAddress("example.com:8080")).toBe("https://example.com:8080");
    expect(toFullAddress("mira@example.com")).toBe("mailto:mira@example.com");
    expect(toFullAddress("mailto:mira@example.com")).toBe("mailto:mira@example.com");
    expect(toFullAddress("пример.бг")).toBe("https://пример.бг");
  });

  it("is null for everything that can't be a link", () => {
    for (const address of [...REFUSED, "bell", "javascript:alert(1).com"]) {
      expect(toFullAddress(address)).toBeNull();
    }
  });
});
