import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { SessionUser } from "@/types";
import * as authService from "@/services/authService";

interface AuthCtx {
  user: SessionUser | null;
  loading: boolean;
  login: (code: string, password: string, remember?: boolean) => Promise<SessionUser>;
  logout: () => void;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setUser(authService.getSession());
    setLoading(false);
  }, []);

  const value: AuthCtx = {
    user,
    loading,
    login: async (code, password, remember = true) => {
      const u = authService.login(code, password, remember);
      setUser(u);
      return u;
    },
    logout: () => {
      authService.logout();
      setUser(null);
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth fuera de AuthProvider");
  return v;
}
