import { supabase } from "@/lib/supabase";

export interface CsvImportResult {
  inserted: number;
  skipped: number;
  errors: { row: number; message: string }[];
}

/**
 * Inserta filas en una tabla de Supabase con manejo de duplicados y errores.
 * Asume que el CSV ya fue parseado (PapaParse) y validado por el cliente.
 *
 * @param table  nombre exacto de la tabla en Supabase
 * @param rows   array de objetos con los nombres de columna ya mapeados
 * @param chunk  tamaño de lote (defecto 200)
 */
export async function importCsvRows(
  table: string,
  rows: Record<string, unknown>[],
  chunk = 200,
): Promise<CsvImportResult> {
  const result: CsvImportResult = { inserted: 0, skipped: 0, errors: [] };
  const sb = supabase();

  for (let i = 0; i < rows.length; i += chunk) {
    const batch = rows.slice(i, i + chunk);
    const { error, count } = await sb
      .from(table)
      .insert(batch as any, { count: "exact" });

    if (error) {
      // Si el lote falla, intenta fila por fila para reportar errores individuales
      for (let j = 0; j < batch.length; j++) {
        const { error: rowErr } = await sb.from(table).insert([batch[j]] as any);
        if (rowErr) {
          if (rowErr.code === "23505") {
            result.skipped++; // duplicado
          } else {
            result.errors.push({ row: i + j + 1, message: rowErr.message });
          }
        } else {
          result.inserted++;
        }
      }
    } else {
      result.inserted += count ?? batch.length;
    }
  }

  return result;
}
