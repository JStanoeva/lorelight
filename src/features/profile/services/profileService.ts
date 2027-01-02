import { supabase } from "../../../lib/supabase.ts";
import { authService } from "../../auth/services/authService.ts";
import { isValidUuid } from "../../../shared/utils/isValidUuid.ts";
import type { ProfilePayload } from "../utils/profileValidation.ts";

// The next save waits for the one before it
const SAVE_TIMEOUT_MS = 30_000;

const PROFILE_COLUMNS = "id, username, display_name, bio, avatar_url, star_color, created_at";

export type Profile = NonNullable<Awaited<ReturnType<typeof getProfileById>>>;

// Returns null when no profile has this id (e.g. a mistyped link)
async function getProfileById(userId: string | undefined, signal?: AbortSignal) {
  if (!isValidUuid(userId)) {
    return null;
  }

  const query = supabase.from("profiles").select(PROFILE_COLUMNS).eq("id", userId);
  // With a signal it's the autosave that asks, and it tries again itself
  const { data, error } = await (signal ? query.abortSignal(signal).retry(false) : query).maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

// While the profile is being edited, where nothing else could be saved until there's an answer
async function getLatestProfile(userId: string) {
  await authService.checkLogin(userId);
  return getProfileById(userId, AbortSignal.timeout(SAVE_TIMEOUT_MS));
}

// Returns null when no row was updated: the profile doesn't exist or isn't the user's
async function saveProfile(userId: string, changes: Partial<ProfilePayload>) {
  await authService.checkLogin(userId);

  const { data, error } = await supabase
    .from("profiles")
    .update(changes)
    .eq("id", userId)
    .select(PROFILE_COLUMNS)
    .abortSignal(AbortSignal.timeout(SAVE_TIMEOUT_MS))
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

export const profileService = { getProfileById, getLatestProfile, saveProfile };
