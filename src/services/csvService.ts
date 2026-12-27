// csvService — parseo PapaParse + import contra Supabase usando adminService.
// Endurecido (auditoría SIA, ronda 1):
//   - Límite de tamaño de archivo (5 MB).
//   - Límite de filas (5000).
//   - Validación de longitudes, correo, teléfono, turno/estatus, grado.
//   - Normalización: trim + colapso de espacios + vacío → null.

import Papa from "papaparse";
import { adminService } from "./adminService";
import { db } from "@/lib/dataStore";
import { CSV_TEMPLATES, type TemplateKey } from "@/utils/csvTemplates";

// ----- Límites globales -----
export const CSV_MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
export const CSV_MAX_ROWS = 5000;
const MAX_TEXT_LEN = 255;
const MAX_LONG_TEXT_LEN = 500;

// Columnas opcionales por plantilla (no se reportan como faltantes).
const OPTIONAL_HEADERS: Partial<Record<TemplateKey, string[]>> = {
  alumnos: ["tutor_nombre", "tutor_parentesco", "tutor_telefono"],
  materias: ["clave_materia", "grupo", "profesor_codigo", "aula"],
};

export type ImportMode = "create" | "update" | "upsert";

export interface ImportSummary {
  inserted: number;
  updated: number;
  skipped: number;
  errors: { row: number; msg: string }[];
}

// ----- Helpers de normalización / validación -----
const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const PHONE_RE = /^[+\d][\d\s\-().]{5,19}$/;
const CODE_RE = /^[A-Za-z0-9._\-]{1,32}$/;
const SHIFT_SET = new Set(["matutino", "vespertino"]);
const STATUS_SET = new Set(["activo", "inactivo", "egresado", "baja"]);

function norm(v: string | undefined | null): string | null {
  if (v == null) return null;
  const t = String(v).replace(/\s+/g, " ").trim();
  return t.length === 0 ? null : t;
}

function ensureLen(field: string, v: string | null, max = MAX_TEXT_LEN): string | null {
  if (v == null) return null;
  if (v.length > max) throw new Error(`${field} excede ${max} caracteres`);
  return v;
}

function requireField(name: string, v: string | null): string {
  if (!v) throw new Error(`${name} es obligatorio`);
  return v;
}

function validEmail(v: string): string {
  if (!EMAIL_RE.test(v)) throw new Error(`correo inválido: ${v}`);
  if (v.length > MAX_TEXT_LEN) throw new Error("correo demasiado largo");
  return v.toLowerCase();
}

function validPhoneOptional(v: string | null): string | null {
  if (v == null) return null;
  if (!PHONE_RE.test(v)) throw new Error(`tutor_telefono inválido: ${v}`);
  return v;
}

function validCode(v: string): string {
  if (!CODE_RE.test(v)) throw new Error(`codigo inválido: ${v}`);
  return v;
}

function validShift(v: string | null): "matutino" | "vespertino" {
  const t = (v ?? "matutino").toLowerCase();
  if (!SHIFT_SET.has(t)) throw new Error(`turno inválido: ${v}`);
  return t as "matutino" | "vespertino";
}

function validStatus(v: string | null): string {
  const t = (v ?? "activo").toLowerCase();
  if (!STATUS_SET.has(t)) throw new Error(`estatus inválido: ${v}`);
  return t;
}

function validGrado(v: string | null): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > 12) throw new Error(`grado inválido: ${v}`);
  return n;
}

// ----- Parseo / validación de headers -----
export function parseCsvFile(
  file: File,
): Promise<{ headers: string[]; rows: Record<string, string>[] }> {
  return new Promise((resolve, reject) => {
    if (file.size > CSV_MAX_FILE_BYTES) {
      reject(
        new Error(
          `Archivo demasiado grande (máx ${Math.round(CSV_MAX_FILE_BYTES / 1024 / 1024)} MB)`,
        ),
      );
      return;
    }
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (res) => {
        const rows = res.data ?? [];
        if (rows.length > CSV_MAX_ROWS) {
          reject(new Error(`Demasiadas filas (máx ${CSV_MAX_ROWS})`));
          return;
        }
        resolve({ headers: res.meta.fields ?? [], rows });
      },
      error: (err) => reject(err),
    });
  });
}

export function validateAgainstTemplate(headers: string[], key: TemplateKey) {
  const expected = CSV_TEMPLATES[key].headers;
  const optional = OPTIONAL_HEADERS[key] ?? [];
  const required = expected.filter((h) => !optional.includes(h));
  const missing = required.filter((h) => !headers.includes(h));
  const extra = headers.filter((h) => !expected.includes(h));
  return { expected, missing, extra };
}

function studentExists(codigo: string) {
  return db().students.some((s) => s.codigo.toUpperCase() === codigo.toUpperCase());
}

export async function importRows(
  key: TemplateKey,
  rows: Record<string, string>[],
  mode: ImportMode = "upsert",
): Promise<ImportSummary> {
  const summary: ImportSummary = { inserted: 0, updated: 0, skipped: 0, errors: [] };

  if (rows.length > CSV_MAX_ROWS) {
    summary.errors.push({ row: 0, msg: `Demasiadas filas (máx ${CSV_MAX_ROWS})` });
    return summary;
  }

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    try {
      switch (key) {
        case "alumnos": {
          const codigo = validCode(requireField("codigo", norm(r.codigo)));
          const nombre = ensureLen("nombre", requireField("nombre", norm(r.nombre)))!;
          const ap = ensureLen(
            "apellido_paterno",
            requireField("apellido_paterno", norm(r.apellido_paterno)),
          )!;
          const am = ensureLen("apellido_materno", norm(r.apellido_materno));
          const correo = validEmail(requireField("correo", norm(r.correo))!);
          const carrera = ensureLen("carrera", requireField("carrera", norm(r.carrera)))!;
          const grado = validGrado(norm(r.grado));
          const grupo = ensureLen("grupo", requireField("grupo", norm(r.grupo)), 32)!;
          const turno = validShift(norm(r.turno));
          const estatus = validStatus(norm(r.estatus));
          const tutorNombre = ensureLen("tutor_nombre", norm(r.tutor_nombre), MAX_LONG_TEXT_LEN);
          const tutorParentesco = ensureLen("tutor_parentesco", norm(r.tutor_parentesco), 64);
          const tutorTelefono = validPhoneOptional(
            ensureLen("tutor_telefono", norm(r.tutor_telefono), 32),
          );

          const exists = studentExists(codigo);
          if (exists && mode === "create") {
            summary.skipped++;
            continue;
          }
          if (!exists && mode === "update") {
            summary.skipped++;
            continue;
          }

          await adminService.addStudent({
            codigo,
            nombre,
            apellido_paterno: ap,
            apellido_materno: am ?? "",
            correo,
            carrera,
            grado,
            grupo,
            turno,
            estatus: estatus as any,
            tutor_nombre: tutorNombre,
            tutor_parentesco: tutorParentesco,
            tutor_telefono: tutorTelefono,
          });
          if (exists) summary.updated++;
          else summary.inserted++;
          break;
        }
        case "profesores": {
          const codigo = validCode(requireField("codigo", norm(r.codigo)));
          const nombre = ensureLen("nombre", requireField("nombre", norm(r.nombre)))!;
          const ap = ensureLen(
            "apellido_paterno",
            requireField("apellido_paterno", norm(r.apellido_paterno)),
          )!;
          const am = ensureLen("apellido_materno", norm(r.apellido_materno));
          const correo = validEmail(requireField("correo", norm(r.correo))!);
          const departamento = ensureLen("departamento", norm(r.departamento));
          const estatus = validStatus(norm(r.estatus));
          await adminService.addTeacher({
            codigo,
            nombre,
            apellido_paterno: ap,
            apellido_materno: am ?? "",
            correo,
            departamento: departamento ?? "",
            estatus: estatus as any,
          });
          summary.inserted++;
          break;
        }
        case "materias": {
          const rawCode = norm(r.clave_materia);
          const clave = rawCode ? validCode(rawCode) : null;
          const nombre = ensureLen("nombre", requireField("nombre", norm(r.nombre)))!;
          const carrera = ensureLen("carrera", requireField("carrera", norm(r.carrera)))!;
          const semestre = validGrado(norm(r.semestre));
          await adminService.addSubject({
            clave_materia: clave || "",
            catalog_code: clave,
            nombre,
            carrera,
            semestre,
            grupo: ensureLen("grupo", norm(r.grupo), 32) ?? "",
            profesor_codigo: ensureLen("profesor_codigo", norm(r.profesor_codigo), 32) ?? "",
            aula: ensureLen("aula", norm(r.aula), 32) ?? "",
          });
          summary.inserted++;
          break;
        }
        case "horarios": {
          await adminService.addSchedule({
            materia_clave: validCode(requireField("materia_clave", norm(r.materia_clave))),
            dia: (norm(r.dia) as any) || "lunes",
            hora_inicio: ensureLen(
              "hora_inicio",
              requireField("hora_inicio", norm(r.hora_inicio)),
              8,
            )!,
            hora_fin: ensureLen("hora_fin", requireField("hora_fin", norm(r.hora_fin)), 8)!,
            aula: ensureLen("aula", norm(r.aula), 32) ?? "",
          });
          summary.inserted++;
          break;
        }
        case "grupos": {
          await adminService.addGrupo({
            grupo: ensureLen("grupo", requireField("grupo", norm(r.grupo)), 32)!,
            carrera: ensureLen("carrera", requireField("carrera", norm(r.carrera)))!,
            semestre: validGrado(norm(r.semestre)),
            turno: validShift(norm(r.turno)),
          });
          summary.inserted++;
          break;
        }
        case "carreras": {
          await adminService.addCarrera({
            clave: validCode(requireField("clave", norm(r.clave))),
            nombre: ensureLen("nombre", requireField("nombre", norm(r.nombre)))!,
            coordinador: ensureLen("coordinador", norm(r.coordinador)) ?? "",
            departamento: ensureLen("departamento", norm(r.departamento)) ?? "",
          });
          summary.inserted++;
          break;
        }
      }
    } catch (e: any) {
      const msg = e?.message || e?.error_description || "Error desconocido";
      summary.errors.push({ row: i + 2, msg });
    }
  }

  return summary;
}
