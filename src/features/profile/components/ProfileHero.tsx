import type { ReactNode } from "react";
import ProfileSky from "./ProfileSky.tsx";

interface ProfileHeroProps {
  seed: string;
  isCompact?: boolean;
  children: ReactNode;
}

export default function ProfileHero({ seed, isCompact = false, children }: ProfileHeroProps) {
  return (
    <div className={isCompact ? "profile-hero profile-hero-compact" : "profile-hero"}>
      <ProfileSky seed={seed} />
      <div className="profile-hero-inner site-column">{children}</div>
    </div>
  );
}
