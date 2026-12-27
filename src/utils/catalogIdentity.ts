/** Identifiers are for joins only; a missing CRN must never display an internal UUID. */
export function displaySubjectCode(s: { catalog_code?: string | null; clave_materia: string }) {
  return (s.catalog_code === undefined ? s.clave_materia : s.catalog_code)?.trim() || "Sin CRN";
}

export function catalogCodeForWrite(s: { catalog_code?: string | null; clave_materia: string }) {
  return (s.catalog_code === undefined ? s.clave_materia : s.catalog_code)?.trim() || null;
}
