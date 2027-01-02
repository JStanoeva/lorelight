import type { User } from "@supabase/supabase-js";

const SAVED_USERNAME_PATTERN = /^[a-z0-9]{3,30}$/;

// Users can edit their own metadata, and an object shown as text would crash the page
export function getUsername(user: User) {
  const username: unknown = user.user_metadata?.username;
  return typeof username === "string" && SAVED_USERNAME_PATTERN.test(username) ? username : "";
}
