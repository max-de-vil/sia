import { supabase } from "@/lib/supabase";
import type { ProfileRow, Role } from "@/types/db";

const SESSION_KEY = "uni.attn.session";

export interface AppSession {
  profileId: string;
  code: string;
  role: Role;
  name: string;
  email: string;
}

function persist(s: AppSession | null) {
  if (typeof window === "undefined") return;
  if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
  else localStorage.removeItem(SESSION_KEY);
}

export const authService = {
  getSession(): AppSession | null {
    if (typeof window === "undefined") return null;
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AppSession) : null;
  },

  /**
   * Login personalizado contra la tabla profiles.
   * IMPORTANTE: en producción, mueve la verificación de contraseña a un
   * Edge Function o migra a Supabase Auth — el password_hash NO debe
   * compararse en el cliente.
   */
  async login(code: string, password: string): Promise<AppSession> {
    const { data, error } = await supabase()
      .from("profiles")
      .select("*")
      .eq("code", code)
      .eq("active", true)
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error("Código no encontrado");
    const row = data as ProfileRow;
    if (!row.password_hash || row.password_hash !== password) {
      throw new Error("Contraseña incorrecta");
    }
    const session: AppSession = {
      profileId: row.id,
      code: row.code,
      role: row.role,
      email: row.email,
      name: [row.first_name, row.last_name_paternal, row.last_name_maternal]
        .filter(Boolean)
        .join(" "),
    };
    persist(session);
    return session;
  },

  logout() {
    persist(null);
  },
};
