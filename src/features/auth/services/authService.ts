import type { Session } from "@supabase/supabase-js";
import { supabase } from "../../../lib/supabase.ts";

// Renewing the login can take forever when a laptop has just woken up
const LOGIN_TIMEOUT_MS = 15_000;

interface Credentials {
  email: string;
  password: string;
}

interface NewAccount extends Credentials {
  username: string;
}

interface PasswordChange {
  currentPassword: string;
  password: string;
}

function onAuthChange(callback: (session: Session | null) => void) {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => callback(session));

  return () => data.subscription.unsubscribe();
}

async function signIn({ email, password }: Credentials) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    throw error;
  }

  return data;
}

async function signUp({ email, password, username }: NewAccount) {
  // A database trigger creates the user's profile from this username.
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { username: username.toLowerCase() } },
  });

  if (error) {
    throw error;
  }

  return data;
}

async function signOut() {
  // "local" ends only this browser's session, not the account's sessions elsewhere.
  const { error } = await supabase.auth.signOut({ scope: "local" });

  if (!error) {
    return;
  }

  // Supabase normally clears the stored session even when the request fails, so report the error
  // only if this browser is still logged in.
  const { data, error: sessionError } = await supabase.auth.getSession();

  if (data.session || sessionError) {
    throw error;
  }
}

// Supabase checks the current password, and logs out the account's other devices.
async function changePassword({ currentPassword, password }: PasswordChange) {
  const { error } = await supabase.auth.updateUser({ password, current_password: currentPassword });

  if (error) {
    throw error;
  }
}

// An answer can get lost on the way, after the account is already deleted
async function isAccountGone() {
  const { error } = await supabase.auth.getUser();
  return error?.code === "user_not_found";
}

// Deletes the account with everything in it, for good. The database only takes this from a login that's
// a few minutes old, so the user logs in once more, which also checks the password.
async function deleteAccount(credentials: Credentials) {
  try {
    await signIn(credentials);
    const { error } = await supabase.rpc("delete_my_account");

    if (error) {
      throw error;
    }
  } catch (error) {
    if (!(await isAccountGone())) {
      throw error;
    }
  }
}

// When a login can't be renewed, a request goes out as a guest's, and the answer lacks what only the
// writer may read without saying so. The next save would delete it. `userId`: only for this one.
async function checkLogin(userId?: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const lateAnswer = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new TypeError("The login wasn't renewed in time.")), LOGIN_TIMEOUT_MS);
  });
  const { data, error } = await Promise.race([supabase.auth.getSession(), lateAnswer]).finally(() => clearTimeout(timer));
  if (error) {
    throw error;
  }
  if (userId && data.session?.user.id !== userId) {
    throw new Error("The writer isn't logged in any more.");
  }
}

async function isUsernameTaken(username: string) {
  // Usernames are saved in lowercase, so this check ignores letter case.
  const { data, error } = await supabase
    .from("profiles")
    .select("id")
    .eq("username", username.toLowerCase())
    // Offline, the default retries would hold back the error message for about 7 seconds
    .retry(false)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data !== null;
}

export const authService = {
  onAuthChange,
  signIn,
  signUp,
  signOut,
  changePassword,
  deleteAccount,
  checkLogin,
  isUsernameTaken,
};
