import { describe, expect, it, vi } from "vitest";
import type { Profile } from "../services/profileService.ts";
import { onSavedProfile, pickNewest, showSavedProfile } from "./savedProfile.ts";

const profile: Profile = {
  id: "mira",
  username: "mira",
  display_name: "Mira Vale",
  bio: null,
  avatar_url: null,
  star_color: "gold",
  created_at: "2026-04-17T14:00:00+00:00",
};

describe("a saved profile", () => {
  it("is told to everybody who listens, until they stop", () => {
    const listener = vi.fn();
    const stopListening = onSavedProfile(listener);
    showSavedProfile(profile);
    stopListening();
    showSavedProfile({ ...profile, bio: "Rivers." });
    expect(listener.mock.calls).toEqual([[profile]]);
  });

  it("is newer than an answer that was asked for before it", () => {
    const askedAt = performance.now() - 1;
    const saved = { ...profile, bio: "Newest." };
    showSavedProfile(saved);
    expect(pickNewest(profile, askedAt)).toBe(saved);
    expect(pickNewest(profile, performance.now() + 1)).toBe(profile);
  });

  it("says nothing about another profile, or one that's gone", () => {
    const other = { ...profile, id: "oswin" };
    showSavedProfile(profile);
    expect(pickNewest(other, 0)).toBe(other);
    expect(pickNewest(null, 0)).toBe(null);
  });
});
