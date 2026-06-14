// authService — capa fina sobre Supabase Auth.
// El flujo de activación usa OTP magic link + updateUser({ password }).

import { supabase } from "@/lib/supabase";
import type { Session } from "@supabase/supabase-js";

export interface AppProfile {
  profileId: string;
  authUserId: string;
  code: string;
  role: "alumno" | "profesor" | "admin" | "control";
  name: string;
  email: string;
}

const ROLE_MAP: Record<string, AppProfile["role"]> = {
  student: "alumno",
  teacher: "profesor",
  admin: "admin",
  control_escolar: "control",
};

/** Resuelve el código institucional → email via RPC pública. */
async function resolveEmailByCode(code: string): Promise<string> {
  const { data, error } = await supabase.rpc("get_email_by_code", {
    p_code: code.trim(),
  });
  if (error) throw error;
  if (!data) throw new Error("Código institucional no encontrado");
  return data as string;
}

export async function loginWithCode(code: string, password: string): Promise<void> {
  const email = await resolveEmailByCode(code);
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    // Mapea errores comunes a mensajes claros en español
    if (error.message.includes("Invalid login")) {
      throw new Error("Contraseña incorrecta");
    }
    if (error.message.includes("Email not confirmed")) {
      throw new Error("Cuenta no activada. Revisa tu correo.");
    }
    throw error;
  }
  const { error: linkErr } = await supabase.rpc("link_profile_to_auth", {
    p_code: code.trim(),
    p_email: email,
  });
  if (linkErr) throw linkErr;
}

export async function logout() {
  await supabase.auth.signOut();
}

export async function getSession(): Promise<Session | null> {
  const { data } = await supabase.auth.getSession();
  return data.session;
}

/**
 * Activación paso 1: valida que el código + correo correspondan a un profile
 * pre-cargado y aún sin auth_user_id, y envía un magic link al correo.
 * Cuando el usuario haga click, aterriza en /auth/callback con sesión activa.
 */
export async function startActivation(code: string, email: string) {
  // Verifica que el código institucional resuelva al mismo correo provisto.
  const expected = await resolveEmailByCode(code);
  if (expected.toLowerCase() !== email.trim().toLowerCase()) {
    throw new Error("El correo no coincide con el código institucional");
  }
  const redirectTo = `${window.location.origin}/auth/callback?flow=activate&institutional_code=${encodeURIComponent(code.trim())}`;
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: {
      shouldCreateUser: true,
      emailRedirectTo: redirectTo,
    },
  });
  if (error) throw error;
}

/**
 * Activación paso final (en /auth/callback): vincula el profile pre-existente
 * con la sesión auth recién creada y establece la contraseña definitiva.
 */
export async function completeActivation(code: string, email: string, newPassword: string) {
  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userData.user) throw new Error("Sesión de activación no válida");

  const authEmail = userData.user.email ?? email;
  if (authEmail.toLowerCase() !== email.trim().toLowerCase()) {
    throw new Error("El correo autenticado no coincide con el perfil");
  }

  const { error: pwdErr } = await supabase.auth.updateUser({ password: newPassword });
  if (pwdErr) throw pwdErr;

  const { error: linkErr } = await supabase.rpc("link_profile_to_auth", {
    p_code: code.trim() || null,
    p_email: authEmail,
  });
  if (linkErr) throw linkErr;
}

/** Recuperación paso 1: envía correo con link de reset al usuario. */
export async function requestPasswordReset(code: string): Promise<string> {
  const email = await resolveEmailByCode(code);
  const { data: masked } = await supabase.rpc("get_masked_email_by_code", {
    p_code: code.trim(),
  });
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  });
  if (error) throw error;
  return (masked as string) || email;
}

/** Recuperación paso 2: actualiza la contraseña con la sesión recovery activa. */
export async function setNewPassword(newPassword: string) {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error("Sesión de recuperación no válida");
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw error;
}

/** Resuelve el AppProfile a partir de la sesión actual. */
export async function loadAppProfile(authUserId: string): Promise<AppProfile | null> {
  // No leemos `email` desde profiles: el column-grant de la migración 0010
  // bloquea esa columna para el rol `authenticated`. El email lo obtenemos
  // de la sesión auth (siempre disponible para el usuario actual).
  const { data, error } = await supabase
    .from("profiles")
    .select("id, code, role, first_name, last_name_paternal, last_name_maternal")
    .eq("auth_user_id", authUserId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { data: userData } = await supabase.auth.getUser();
  const email = userData.user?.email ?? "";
  return {
    profileId: data.id,
    authUserId,
    code: data.code,
    role: (() => {
      const mapped = ROLE_MAP[data.role];
      if (!mapped) {
        if (import.meta.env.DEV) {
          // eslint-disable-next-line no-console
          console.warn("[authService] Rol desconocido recibido del backend:", data.role);
        }
        return "alumno";
      }
      return mapped;
    })(),
    name: [data.first_name, data.last_name_paternal, data.last_name_maternal]
      .filter(Boolean)
      .join(" "),
    email,
  };
}
