// csvService — parseo PapaParse + import contra Supabase usando adminService.
// Soporta modos: create | update | upsert.

import Papa from "papaparse";
import { adminService } from "./adminService";
import { db } from "@/lib/dataStore";
import { CSV_TEMPLATES, type TemplateKey } from "@/utils/csvTemplates";

// Columnas opcionales por plantilla (no se reportan como faltantes).
const OPTIONAL_HEADERS: Partial<Record<TemplateKey, string[]>> = {
  alumnos: ["tutor_nombre", "tutor_parentesco", "tutor_telefono"],
};

export type ImportMode = "create" | "update" | "upsert";

export interface ImportSummary {
  inserted: number; // creados
  updated: number;
  skipped: number;
  errors: { row: number; msg: string }[];
}

export function parseCsvFile(
  file: File,
): Promise<{ headers: string[]; rows: Record<string, string>[] }> {
  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (res) => resolve({ headers: res.meta.fields ?? [], rows: res.data }),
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

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    try {
      switch (key) {
        case "alumnos": {
          const codigo = (r.codigo || "").trim();
          if (!codigo) throw new Error("codigo vacío");
          const exists = studentExists(codigo);
          if (exists && mode === "create") { summary.skipped++; continue; }
          if (!exists && mode === "update") { summary.skipped++; continue; }

          await adminService.addStudent({
            codigo,
            nombre: r.nombre,
            apellido_paterno: r.apellido_paterno,
            apellido_materno: r.apellido_materno,
            correo: r.correo,
            carrera: r.carrera,
            grado: Number(r.grado),
            grupo: r.grupo,
            turno: (r.turno as any) || "matutino",
            estatus: (r.estatus as any) || "activo",
            tutor_nombre: r.tutor_nombre?.trim() || null,
            tutor_parentesco: r.tutor_parentesco?.trim() || null,
            tutor_telefono: r.tutor_telefono?.trim() || null,
          });
          if (exists) summary.updated++; else summary.inserted++;
          break;
        }
        case "profesores":
          await adminService.addTeacher({
            codigo: r.codigo,
            nombre: r.nombre,
            apellido_paterno: r.apellido_paterno,
            apellido_materno: r.apellido_materno,
            correo: r.correo,
            departamento: r.departamento,
            estatus: (r.estatus as any) || "activo",
          });
          summary.inserted++;
          break;
        case "materias":
          await adminService.addSubject({
            clave_materia: r.clave_materia,
            nombre: r.nombre,
            carrera: r.carrera,
            semestre: Number(r.semestre),
            grupo: r.grupo,
            profesor_codigo: r.profesor_codigo,
            aula: r.aula,
          });
          summary.inserted++;
          break;
        case "horarios":
          await adminService.addSchedule({
            materia_clave: r.materia_clave,
            dia: r.dia as any,
            hora_inicio: r.hora_inicio,
            hora_fin: r.hora_fin,
            aula: r.aula,
          });
          summary.inserted++;
          break;
        case "grupos":
          await adminService.addGrupo({
            grupo: r.grupo,
            carrera: r.carrera,
            semestre: Number(r.semestre),
            turno: (r.turno as any) || "matutino",
          });
          summary.inserted++;
          break;
        case "carreras":
          await adminService.addCarrera({
            clave: r.clave,
            nombre: r.nombre,
            coordinador: r.coordinador,
            departamento: r.departamento,
          });
          summary.inserted++;
          break;
      }
    } catch (e: any) {
      const msg = e?.message || e?.error_description || "Error desconocido";
      summary.errors.push({ row: i + 2, msg });
    }
  }

  return summary;
}
