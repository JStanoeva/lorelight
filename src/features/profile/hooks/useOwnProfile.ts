import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../auth/hooks/useAuth.ts";
import { profileService } from "../services/profileService.ts";
import type { Profile } from "../services/profileService.ts";

interface OwnProfileResult {
  key: string | null;
  userId?: string;
  profile: Profile | null;
  error: unknown;
}

// When `reloadKey` changes, the profile is asked for again
export function useOwnProfile(reloadKey = "") {
  const { user } = useAuth();
  const userId = user?.id;
  const [reloadCount, setReloadCount] = useState(0);
  const [result, setResult] = useState<OwnProfileResult>({ key: null, profile: null, error: null });

  // A new key means a new request: another user, a new reloadKey or a refetch(). No user, no key:
  // nothing to load.
  const requestKey = userId && `${userId}|${reloadKey}|${reloadCount}`;

  useEffect(() => {
    if (!requestKey) {
      return;
    }

    let isStale = false;

    profileService.getProfileById(userId).then(
      (profile) => {
        if (!isStale) setResult({ key: requestKey, userId, profile, error: null });
      },
      (error) => {
        if (isStale) return;
        setResult((last) => ({
          key: requestKey,
          userId,
          profile: last.userId === userId ? last.profile : null,
          error,
        }));
      },
    );

    return () => {
      isStale = true;
    };
  }, [userId, requestKey]);

  const refetch = useCallback(() => setReloadCount((count) => count + 1), []);

  // Loading is derived, so the effect never calls setState synchronously.
  const isLoading = !requestKey || result.key !== requestKey;

  return {
    // The last profile stays while it's asked for again, so the header's portrait never blinks
    profile: result.userId === userId ? result.profile : null,
    error: isLoading ? null : result.error,
    isLoading,
    refetch,
  };
}
