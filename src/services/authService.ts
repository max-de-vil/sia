import type { Role, SessionUser } from "@/types";
import { db, persist } from "@/mock/store";

const SESSION_KEY = "uni.attn.session.v1";
const REMEMBER_KEY = "uni.attn.remember.v1";

export function getSession(): SessionUser | null {
  if (typeof localStorage === "undefined") return null;
  const raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

export function login(code: string, password: string, remember = true): SessionUser {
  const upper = code.trim().toUpperCase();
  const data = db();

  const admin = data.admins.find((a) => a.codigo.toUpperCase() === upper);
  if (admin) {
    if (admin.password !== password) throw new Error("Contraseña incorrecta");
    return persistSession({ code: admin.codigo, role: "admin", name: admin.nombre, email: admin.correo }, remember);
  }
  const teacher = data.teachers.find((t) => t.codigo.toUpperCase() === upper);
  if (teacher) {
    if (!teacher.activated) throw new Error("Cuenta no activada. Activa tu cuenta primero.");
    if (teacher.password !== password) throw new Error("Contraseña incorrecta");
    return persistSession(
      { code: teacher.codigo, role: "profesor", name: `${teacher.nombre} ${teacher.apellido_paterno}`, email: teacher.correo },
      remember,
    );
  }
  const student = data.students.find((s) => s.codigo.toUpperCase() === upper);
  if (student) {
    if (!student.activated) throw new Error("Cuenta no activada. Activa tu cuenta primero.");
    if (student.password !== password) throw new Error("Contraseña incorrecta");
    return persistSession(
      { code: student.codigo, role: "alumno", name: `${student.nombre} ${student.apellido_paterno}`, email: student.correo },
      remember,
    );
  }
  throw new Error("Código institucional no encontrado");
}

export function logout() {
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
}

function persistSession(s: SessionUser, remember: boolean) {
  const json = JSON.stringify(s);
  if (remember) {
    localStorage.setItem(SESSION_KEY, json);
    localStorage.setItem(REMEMBER_KEY, "1");
  } else {
    sessionStorage.setItem(SESSION_KEY, json);
  }
  return s;
}

/** Activación: paso 1 valida código + correo. */
export function startActivation(code: string, email: string): { ok: true } {
  const upper = code.trim().toUpperCase();
  const lowerMail = email.trim().toLowerCase();
  const data = db();
  const found =
    data.students.find((s) => s.codigo.toUpperCase() === upper && s.correo.toLowerCase() === lowerMail) ||
    data.teachers.find((t) => t.codigo.toUpperCase() === upper && t.correo.toLowerCase() === lowerMail);
  if (!found) throw new Error("No se encontró un usuario con esos datos institucionales");
  return { ok: true };
}

/** Activación paso 2: crea contraseña. */
export function completeActivation(code: string, password: string) {
  const upper = code.trim().toUpperCase();
  const data = db();
  const s = data.students.find((x) => x.codigo.toUpperCase() === upper);
  if (s) { s.password = password; s.activated = true; persist(); return; }
  const t = data.teachers.find((x) => x.codigo.toUpperCase() === upper);
  if (t) { t.password = password; t.activated = true; persist(); return; }
  throw new Error("Usuario no encontrado");
}

/** Recuperación: validar código y devolver hint de correo. */
export function startRecovery(code: string): { email: string; role: Role } {
  const upper = code.trim().toUpperCase();
  const data = db();
  const s = data.students.find((x) => x.codigo.toUpperCase() === upper);
  if (s) return { email: maskEmail(s.correo), role: "alumno" };
  const t = data.teachers.find((x) => x.codigo.toUpperCase() === upper);
  if (t) return { email: maskEmail(t.correo), role: "profesor" };
  throw new Error("Código no encontrado");
}

export function resetPassword(code: string, password: string) {
  completeActivation(code, password);
}

function maskEmail(email: string) {
  const [u, d] = email.split("@");
  return `${u.slice(0, 2)}•••@${d}`;
}
