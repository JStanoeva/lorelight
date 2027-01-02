import type { ReactNode } from "react";
import AuthPicture from "./AuthPicture.tsx";
import type { AuthPictureProps } from "./AuthPicture.tsx";
import "../styles/auth.css";

interface AuthPanelProps {
  title: string;
  picture: AuthPictureProps;
  // A form with more fields is set a little closer
  isLong?: boolean;
  children: ReactNode;
}

export default function AuthPanel({ title, picture, isLong = false, children }: AuthPanelProps) {
  return (
    <div className={isLong ? "archive-page auth-page auth-page-long" : "archive-page auth-page"}>
      <div className="auth-spread">
        <AuthPicture {...picture} />
        <section className="auth-panel">
          <h1>{title}</h1>
          {children}
        </section>
      </div>
    </div>
  );
}
