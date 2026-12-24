import { createContext } from "react";
import type { User } from "@supabase/supabase-js";
import type { authService } from "../services/authService.ts";

interface AuthContextValue {
  user: User | null;
  isAuthLoading: boolean;
  login: typeof authService.signIn;
  register: typeof authService.signUp;
  logout: typeof authService.signOut;
}

// null means "no AuthProvider above": useAuth throws then, so components never see it.
export const AuthContext = createContext<AuthContextValue | null>(null);
