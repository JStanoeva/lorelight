import type { Profile } from "../services/profileService.ts";

type Listener = (profile: Profile) => void;

const listeners = new Set<Listener>();
let lastSaved: { profile: Profile; savedAt: number } | null = null;

// The header and the profile's own page show the newest version, without asking for it again
export function showSavedProfile(profile: Profile) {
  lastSaved = { profile, savedAt: performance.now() };
  listeners.forEach((listener) => listener(profile));
}

export function onSavedProfile(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// An answer can be older than what was saved while it was on its way. `askedAt`: performance.now()
// right before the question.
export function pickNewest(profile: Profile | null, askedAt: number) {
  const isOlder = lastSaved !== null && lastSaved.profile.id === profile?.id && lastSaved.savedAt > askedAt;
  return isOlder && lastSaved ? lastSaved.profile : profile;
}
