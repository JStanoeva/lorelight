import type { ReactNode } from "react";
import { Navigate } from "react-router";
import { useAuth } from "../hooks/useAuth.ts";

interface OwnerGuardProps {
  ownerId: string;
  redirectTo: string;
  children: ReactNode;
}

// Used under AuthGuard once the record has loaded, so the user is already known.
export default function OwnerGuard({ ownerId, redirectTo, children }: OwnerGuardProps) {
  const { user } = useAuth();

  if (user?.id !== ownerId) {
    return <Navigate to={redirectTo} replace />;
  }

  return children;
}
