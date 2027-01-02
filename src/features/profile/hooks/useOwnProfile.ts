import { useEffect, useState } from "react";
import { useAuth } from "../../auth/hooks/useAuth.ts";
import { profileService } from "../services/profileService.ts";
import type { Profile } from "../services/profileService.ts";
import { onSavedProfile, pickNewest } from "../utils/savedProfile.ts";

interface OwnProfileResult {
  userId: string | null;
  // Null after an error too
  profile: Profile | null;
}

// For the portrait in the header, which follows every change the user saves on the profile
export function useOwnProfile() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [result, setResult] = useState<OwnProfileResult>({ userId: null, profile: null });

  useEffect(() => {
    if (!userId) {
      return;
    }

    let isStale = false;
    const askedAt = performance.now();

    profileService.getProfileById(userId).then(
      (profile) => {
        if (!isStale) setResult({ userId, profile: pickNewest(profile, askedAt) });
      },
      () => {
        // A save can have brought it in the meantime
        if (!isStale) setResult((current) => (current.userId === userId ? current : { userId, profile: null }));
      },
    );
    const stopListening = onSavedProfile((profile) => {
      if (profile.id === userId) setResult({ userId, profile });
    });

    return () => {
      isStale = true;
      stopListening();
    };
  }, [userId]);

  // Derived, so the effect never calls setState synchronously
  const isLoading = result.userId !== userId;
  return { profile: isLoading ? null : result.profile, isLoading };
}
