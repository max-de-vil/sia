// csvSafe — neutraliza CSV / XLSX injection.
// Cualquier celda string que empiece por =, +, -, @, TAB, CR, VT o FF se
// considera potencial fórmula y se prefija con un apóstrofo para que Excel /
// LibreOffice la traten como texto literal.

const DANGEROUS_PREFIX = /^[=+\-@\t\r\u000B\u000C]/;

export function sanitizeCell(value: unknown): string {
  if (value == null) return "";
  const s = String(value);
  if (s.length === 0) return s;
  return DANGEROUS_PREFIX.test(s) ? `'${s}` : s;
}

/** Sanitiza recursivamente los valores string de un objeto plano. */
export function sanitizeRow<T extends Record<string, unknown>>(row: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(row)) {
    const v = row[k];
    out[k] = typeof v === "string" ? sanitizeCell(v) : v;
  }
  return out;
}
