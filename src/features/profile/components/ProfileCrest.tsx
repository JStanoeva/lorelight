import type { ReactNode } from "react";
import Icon from "../../../shared/components/Icon.tsx";
import type { StarColor } from "../constants/starColors.ts";
import "../styles/profile-crest.css";

interface ProfileCrestProps {
  // Missing while the profile is still loading
  starColor?: StarColor;
  children?: ReactNode;
  // A button on its edge
  action?: ReactNode;
}

// The portrait in its ring, with the creator's star on it
export default function ProfileCrest({ starColor, children, action }: ProfileCrestProps) {
  return (
    <div
      className="profile-crest"
      data-star-color={starColor?.value}
      style={starColor && { "--star": starColor.color }}
    >
      <div className="profile-portrait">{children}</div>
      {action}
      <Icon name="flare" size={26} className="profile-crest-star fill-current" />
    </div>
  );
}
