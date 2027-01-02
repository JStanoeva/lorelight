import type { User } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { getUsername } from "./getUsername.ts";

function makeUser(username?: unknown) {
  return { user_metadata: { username } } as unknown as User;
}

describe("getUsername", () => {
  it("returns a saved username", () => {
    expect(getUsername(makeUser("lanternkeeper1"))).toBe("lanternkeeper1");
  });

  it("returns nothing for anything else a user can write into their metadata", () => {
    expect(getUsername(makeUser())).toBe("");
    expect(getUsername(makeUser({ name: "x" }))).toBe("");
    expect(getUsername(makeUser("No Such Name"))).toBe("");
  });
});
