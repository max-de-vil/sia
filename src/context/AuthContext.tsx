/* @refresh reset */
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { SessionUser } from "@/types";
import { supabase } from "@/lib/supabase";
import {
  loadAppProfile,
  loginWithCode,
  logout as authLogout,
} from "@/services/authService";
import { bootstrapFromSupabase, clearStore } from "@/services/bootstrap";

interface AuthCtx {
  user: SessionUser | null;
  loading: boolean;
  bootstrapping: boolean;
  login: (code: string, password: string, remember?: boolean) => Promise<SessionUser>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [bootstrapping, setBootstrapping] = useState(false);
  // Evita repetir el bootstrap cuando Supabase notifica una renovación o
  // revalidación de la misma sesión al volver a una pestaña del navegador.
  const lastBootstrappedUserId = useRef<string | null>(null);
  const bootstrapInFlight = useRef<Promise<void> | null>(null);

  async function syncFromAuthUserId(authUserId: string | null) {
    if (!authUserId) {
      if (lastBootstrappedUserId.current !== null) {
        lastBootstrappedUserId.current = null;
        setUser(null);
        clearStore();
      } else {
        setUser(null);
      }
      return;
    }
    // El mismo usuario ya tiene el store hidratado: no desmontar ni recargar
    // datos al recuperar foco, renovar tokens o recibir SIGNED_IN repetido.
    if (lastBootstrappedUserId.current === authUserId) return;
    if (bootstrapInFlight.current) await bootstrapInFlight.current;
    if (lastBootstrappedUserId.current === authUserId) return;
    const profile = await loadAppProfile(authUserId);
    if (!profile) {
      // Sesión auth válida pero sin profile vinculado todavía (mid-activación).
      setUser(null);
      return;
    }
    const session: SessionUser = {
      code: profile.code,
      role: profile.role,
      name: profile.name,
      email: profile.email,
    };
    setUser(session);
    try {
      setBootstrapping(true);
      const task = bootstrapFromSupabase(profile.role, profile.code).then(() => {
        lastBootstrappedUserId.current = authUserId;
      });
      bootstrapInFlight.current = task;
      await task;
    } catch (err) {
      if (import.meta.env.DEV) {
        // eslint-disable-next-line no-console
        console.error("[bootstrap]", err);
      }
    } finally {
      bootstrapInFlight.current = null;
      setBootstrapping(false);
    }
  }

  useEffect(() => {
    let mounted = true;
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      // La renovación automática del token al volver a una pestaña no cambia
      // el perfil ni requiere volver a descargar todos los datos de la app.
      // INITIAL_SESSION se atiende con getSession() más abajo para evitar un
      // segundo bootstrap simultáneo durante el arranque.
      if (event === "TOKEN_REFRESHED" || event === "INITIAL_SESSION") return;
      syncFromAuthUserId(session?.user.id ?? null);
    });
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      syncFromAuthUserId(data.session?.user.id ?? null).finally(() => {
        if (mounted) setLoading(false);
      });
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const value: AuthCtx = {
    user,
    loading,
    bootstrapping,
    login: async (code, password) => {
      await loginWithCode(code, password);
      // onAuthStateChange disparará el sync; aún así devolvemos el usuario.
      const { data } = await supabase.auth.getSession();
      const profile = data.session
        ? await loadAppProfile(data.session.user.id)
        : null;
      if (!profile) throw new Error("No se pudo cargar el perfil");
      return {
        code: profile.code,
        role: profile.role,
        name: profile.name,
        email: profile.email,
      };
    },
    logout: async () => {
      await authLogout();
      setUser(null);
      clearStore();
    },
    refresh: async () => {
      const { data } = await supabase.auth.getSession();
      await syncFromAuthUserId(data.session?.user.id ?? null);
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth fuera de AuthProvider");
  return v;
}
