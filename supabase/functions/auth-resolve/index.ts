// supabase/functions/auth-resolve/index.ts
//
// Edge Function pública (anon callable) que centraliza los flujos de
// autenticación sensibles a enumeración:
//   - action: "login"    → devuelve email a usar en signInWithPassword
//   - action: "activate" → dispara magic link de activación
//   - action: "reset"    → dispara reset de password
//
// Aplica rate limiting por IP y por código/email en backend (tabla
// public.rate_limits + función public.check_rate_limit).
// Devuelve respuestas uniformes para no filtrar existencia de usuarios.
//
// Variables de entorno (inyectadas por Supabase):
//   - SUPABASE_URL
//   - SUPABASE_SERVICE_ROLE_KEY

import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

type Action = "login" | "activate" | "reset";

interface Body {
  action: Action;
  code?: string;
  email?: string;
}

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Email "trampa" para login con código inexistente: formato válido pero
// inexistente en Supabase Auth → signInWithPassword fallará con mismo
// mensaje que password incorrecta. Indistinguible para el atacante.
const DUMMY_EMAIL = "invalid-login@sia.invalid";

const TXT = {
  rateLimited: "Demasiados intentos. Intenta más tarde.",
  badInput: "Solicitud inválida.",
  serverError: "Error temporal. Intenta más tarde.",
};

function jsonResponse(status: number, body: unknown, extraHeaders?: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      ...(extraHeaders ?? {}),
    },
  });
}

function getClientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for") ?? "";
  const first = xff.split(",")[0]?.trim();
  if (first) return first;
  return req.headers.get("cf-connecting-ip") ?? req.headers.get("x-real-ip") ?? "unknown";
}

async function checkLimit(bucket: string, max: number, windowSeconds: number): Promise<boolean> {
  const { data, error } = await admin.rpc("check_rate_limit", {
    p_bucket: bucket,
    p_max: max,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    console.error("[auth-resolve] check_rate_limit error", error);
    // Fail-closed: si el RL no funciona, bloqueamos.
    return false;
  }
  return data === true;
}

function sanitizeCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const v = raw.trim().toUpperCase();
  if (v.length === 0 || v.length > 64) return null;
  if (!/^[A-Z0-9._-]+$/.test(v)) return null;
  return v;
}

function sanitizeEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const v = raw.trim().toLowerCase();
  if (v.length === 0 || v.length > 254) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return null;
  return v;
}

async function resolveEmail(code: string): Promise<string | null> {
  const { data, error } = await admin.rpc("get_email_by_code", { p_code: code });
  if (error) {
    console.error("[auth-resolve] get_email_by_code error", error);
    return null;
  }
  return (data as string | null) ?? null;
}

async function handleLogin(ip: string, code: string) {
  const ipOk = await checkLimit(`login:ip:${ip}`, 20, 300);
  const codeOk = await checkLimit(`login:code:${code}`, 10, 300);
  if (!ipOk || !codeOk) {
    return jsonResponse(429, { error: TXT.rateLimited }, { "Retry-After": "300" });
  }
  const email = (await resolveEmail(code)) ?? DUMMY_EMAIL;
  return jsonResponse(200, { ok: true, email });
}

async function handleActivate(ip: string, code: string, email: string) {
  const ipOk = await checkLimit(`activate:ip:${ip}`, 5, 600);
  const emailOk = await checkLimit(`activate:email:${email}`, 3, 3600);
  if (!ipOk || !emailOk) {
    return jsonResponse(429, { error: TXT.rateLimited }, { "Retry-After": "600" });
  }
  // Solo enviamos el magic link si el código resuelve al mismo email.
  // En cualquier otro caso devolvemos OK genérico (sin filtrar).
  const expected = await resolveEmail(code);
  if (expected && expected.toLowerCase() === email) {
    const redirectTo = `${getOrigin()}/auth/callback?flow=activate&institutional_code=${encodeURIComponent(code)}`;
    const { error } = await admin.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: true, emailRedirectTo: redirectTo },
    });
    if (error) console.error("[auth-resolve] signInWithOtp error", error);
  }
  return jsonResponse(200, { ok: true });
}

async function handleReset(ip: string, code: string) {
  const ipOk = await checkLimit(`reset:ip:${ip}`, 5, 600);
  const codeOk = await checkLimit(`reset:code:${code}`, 3, 3600);
  if (!ipOk || !codeOk) {
    return jsonResponse(429, { error: TXT.rateLimited }, { "Retry-After": "600" });
  }
  const email = await resolveEmail(code);
  if (email) {
    const { error } = await admin.auth.resetPasswordForEmail(email, {
      redirectTo: `${getOrigin()}/reset-password`,
    });
    if (error) console.error("[auth-resolve] resetPasswordForEmail error", error);
  }
  return jsonResponse(200, { ok: true });
}

// Origin para construir redirects: lo recibe del cliente vía header `origin`
// (validado mínimamente).
let originFromReq = "";
function getOrigin(): string {
  if (originFromReq && /^https?:\/\/[^\s]+$/.test(originFromReq)) return originFromReq;
  return "";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse(405, { error: TXT.badInput });
  }

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return jsonResponse(400, { error: TXT.badInput });
  }

  originFromReq = req.headers.get("origin") ?? "";
  const ip = getClientIp(req);

  try {
    if (body.action === "login") {
      const code = sanitizeCode(body.code);
      if (!code) return jsonResponse(400, { error: TXT.badInput });
      return await handleLogin(ip, code);
    }
    if (body.action === "activate") {
      const code = sanitizeCode(body.code);
      const email = sanitizeEmail(body.email);
      if (!code || !email) return jsonResponse(400, { error: TXT.badInput });
      return await handleActivate(ip, code, email);
    }
    if (body.action === "reset") {
      const code = sanitizeCode(body.code);
      if (!code) return jsonResponse(400, { error: TXT.badInput });
      return await handleReset(ip, code);
    }
    return jsonResponse(400, { error: TXT.badInput });
  } catch (e) {
    console.error("[auth-resolve] unhandled error", e);
    return jsonResponse(500, { error: TXT.serverError });
  }
});
