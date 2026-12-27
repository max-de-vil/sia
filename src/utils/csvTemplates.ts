export type TemplateKey =
  | "alumnos"
  | "profesores"
  | "materias"
  | "horarios"
  | "grupos"
  | "carreras";

export const CSV_TEMPLATES: Record<TemplateKey, { headers: string[]; sample: string[] }> = {
  alumnos: {
    headers: [
      "codigo",
      "nombre",
      "apellido_paterno",
      "apellido_materno",
      "correo",
      "carrera",
      "grado",
      "grupo",
      "turno",
      "estatus",
      "tutor_nombre",
      "tutor_parentesco",
      "tutor_telefono",
    ],
    sample: [
      "A1010",
      "Lucía",
      "Ramírez",
      "Soto",
      "lucia@uni.edu",
      "ISC",
      "3",
      "A",
      "matutino",
      "activo",
      "María Soto",
      "Madre",
      "3331234567",
    ],
  },
  profesores: {
    headers: [
      "codigo",
      "nombre",
      "apellido_paterno",
      "apellido_materno",
      "correo",
      "departamento",
      "estatus",
    ],
    sample: ["P210", "Carlos", "Mendoza", "Vega", "cmendoza@uni.edu", "Sistemas", "activo"],
  },
  materias: {
    headers: ["clave_materia", "nombre", "carrera", "semestre", "grupo", "profesor_codigo", "aula"],
    sample: ["", "CONOCIMIENTO MATEMÁTICO I", "BGUDG", "1", "", "", ""],
  },
  horarios: {
    headers: ["materia_clave", "dia", "hora_inicio", "hora_fin", "aula"],
    sample: ["MAT-101", "lunes", "08:00", "10:00", "B-204"],
  },
  grupos: {
    headers: ["grupo", "carrera", "semestre", "turno"],
    sample: ["A", "ISC", "1", "matutino"],
  },
  carreras: {
    headers: ["clave", "nombre", "coordinador", "departamento"],
    sample: ["ISC", "Ingeniería en Sistemas", "Dra. Pérez", "Sistemas"],
  },
};

import { sanitizeCell } from "./csvSafe";

export function buildCsv(key: TemplateKey): string {
  const t = CSV_TEMPLATES[key];
  return [t.headers.map(sanitizeCell).join(","), t.sample.map(sanitizeCell).join(",")].join("\n");
}

export function downloadCsv(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
