// csvService — parseo PapaParse + import contra Supabase usando adminService.

import Papa from "papaparse";
import { adminService } from "./adminService";
import { CSV_TEMPLATES, type TemplateKey } from "@/utils/csvTemplates";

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
  const missing = expected.filter((h) => !headers.includes(h));
  const extra = headers.filter((h) => !expected.includes(h));
  return { expected, missing, extra };
}

export async function importRows(
  key: TemplateKey,
  rows: Record<string, string>[],
): Promise<{ inserted: number; errors: { row: number; msg: string }[] }> {
  let inserted = 0;
  const errors: { row: number; msg: string }[] = [];

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    try {
      switch (key) {
        case "alumnos":
          await adminService.addStudent({
            codigo: r.codigo,
            nombre: r.nombre,
            apellido_paterno: r.apellido_paterno,
            apellido_materno: r.apellido_materno,
            correo: r.correo,
            carrera: r.carrera,
            grado: Number(r.grado),
            grupo: r.grupo,
            turno: (r.turno as any) || "matutino",
            estatus: (r.estatus as any) || "activo",
          });
          break;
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
          break;
        case "horarios":
          await adminService.addSchedule({
            materia_clave: r.materia_clave,
            dia: r.dia as any,
            hora_inicio: r.hora_inicio,
            hora_fin: r.hora_fin,
            aula: r.aula,
          });
          break;
        case "grupos":
          await adminService.addGrupo({
            grupo: r.grupo,
            carrera: r.carrera,
            semestre: Number(r.semestre),
            turno: (r.turno as any) || "matutino",
          });
          break;
        case "carreras":
          await adminService.addCarrera({
            clave: r.clave,
            nombre: r.nombre,
            coordinador: r.coordinador,
            departamento: r.departamento,
          });
          break;
      }
      inserted++;
    } catch (e: any) {
      const msg = e?.message || e?.error_description || "Error desconocido";
      errors.push({ row: i + 2, msg });
    }
  }

  return { inserted, errors };
}
