// Utilidades de exportación CSV / XLSX para Control Escolar.
// Neutraliza CSV/XLSX injection prefijando con `'` toda celda que comience por
// =, +, -, @, TAB, CR, VT o FF (ver utils/csvSafe).
import * as XLSX from "xlsx";
import { sanitizeCell, sanitizeRow } from "@/utils/csvSafe";

export function exportCSV(filename: string, rows: Record<string, unknown>[]) {
  if (rows.length === 0) {
    download(filename, new Blob(["(sin datos)\n"], { type: "text/csv;charset=utf-8" }));
    return;
  }
  const headers = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    const safe = sanitizeCell(v);
    return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const body = rows.map((r) => headers.map((h) => esc(r[h])).join(",")).join("\n");
  const csv = headers.map(esc).join(",") + "\n" + body;
  download(filename, new Blob([csv], { type: "text/csv;charset=utf-8" }));
}

export function exportXLSX(filename: string, sheets: Record<string, Record<string, unknown>[]>) {
  const wb = XLSX.utils.book_new();
  for (const [name, rows] of Object.entries(sheets)) {
    const safeRows = rows.length ? rows.map(sanitizeRow) : [{ vacio: "sin datos" }];
    const ws = XLSX.utils.json_to_sheet(safeRows);
    XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31));
  }
  XLSX.writeFile(wb, filename);
}

function download(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
