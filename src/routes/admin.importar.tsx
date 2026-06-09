import { useState } from "react";

import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CSV_TEMPLATES, buildCsv, downloadCsv, type TemplateKey } from "@/utils/csvTemplates";
import { importRows, parseCsvFile, validateAgainstTemplate, type ImportMode, type ImportSummary } from "@/services/csvService";

const KEYS: TemplateKey[] = ["alumnos", "profesores", "materias", "horarios", "grupos", "carreras"];

const MODE_LABELS: Record<ImportMode, string> = {
  create: "Crear nuevos registros",
  update: "Actualizar registros existentes",
  upsert: "Crear y actualizar automáticamente",
};

export default function ImportPage() {
  const [tpl, setTpl] = useState<TemplateKey>("alumnos");
  const [mode, setMode] = useState<ImportMode>("upsert");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [missing, setMissing] = useState<string[]>([]);
  const [summary, setSummary] = useState<ImportSummary | null>(null);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const r = await parseCsvFile(file);
      const v = validateAgainstTemplate(r.headers, tpl);
      setHeaders(r.headers);
      setRows(r.rows);
      setMissing(v.missing);
      setSummary(null);
      if (v.missing.length) toast.warning(`Faltan columnas: ${v.missing.join(", ")}`);
      else toast.success(`${r.rows.length} filas listas para importar`);
    } catch (err: any) {
      toast.error(err?.message || "Error leyendo CSV");
    }
  }

  async function onImport() {
    if (missing.length) return toast.error("Corrige las columnas faltantes antes de importar");
    try {
      const res = await importRows(tpl, rows, mode);
      setSummary(res);
      toast.success(`${res.inserted} creados · ${res.updated} actualizados · ${res.skipped} omitidos`);
      if (res.errors.length) {
        toast.error(`${res.errors.length} errores`, {
          description: res.errors
            .slice(0, 3)
            .map((e) => `Fila ${e.row}: ${e.msg}`)
            .join("\n"),
        });
      }
    } catch (err: any) {
      toast.error(err?.message || "Error al importar");
    }
  }

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <h3 className="text-lg font-semibold flex items-center gap-2"><Download className="h-4 w-4 text-gold" /> Plantillas CSV</h3>
        <p className="text-sm text-muted-foreground mt-1">Descarga la plantilla con las columnas correctas. La plantilla de alumnos incluye los campos opcionales <code>tutor_nombre</code>, <code>tutor_parentesco</code>, <code>tutor_telefono</code>; CSVs anteriores de 10 columnas siguen siendo compatibles.</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {KEYS.map((k) => (
            <button key={k} onClick={() => downloadCsv(`${k}.csv`, buildCsv(k))} className="flex items-center justify-between rounded-xl border border-border p-3 text-left hover:border-gold transition">
              <div>
                <p className="font-medium capitalize">{k}.csv</p>
                <p className="text-[11px] text-muted-foreground">{CSV_TEMPLATES[k].headers.length} columnas</p>
              </div>
              <Download className="h-4 w-4 text-muted-foreground" />
            </button>
          ))}
        </div>
      </Card>

      <Card className="p-6">
        <h3 className="text-lg font-semibold flex items-center gap-2"><Upload className="h-4 w-4 text-gold" /> Importar archivo</h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div>
            <label className="text-xs text-muted-foreground">Tipo de datos</label>
            <Select value={tpl} onValueChange={(v) => { setTpl(v as TemplateKey); setRows([]); setHeaders([]); setMissing([]); setSummary(null); }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {KEYS.map((k) => <SelectItem key={k} value={k} className="capitalize">{k}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Modo de importación</label>
            <Select value={mode} onValueChange={(v) => setMode(v as ImportMode)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {(Object.keys(MODE_LABELS) as ImportMode[]).map((m) => (
                  <SelectItem key={m} value={m}>{MODE_LABELS[m]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Archivo .csv</label>
            <input type="file" accept=".csv,text/csv" onChange={onFile} className="block w-full rounded-md border border-border bg-card px-3 py-2 text-sm file:mr-3 file:rounded file:border-0 file:bg-primary file:px-3 file:py-1 file:text-primary-foreground" />
          </div>
        </div>

        {tpl !== "alumnos" && mode !== "create" && (
          <p className="mt-3 text-xs text-muted-foreground">El modo «actualizar» solo está optimizado para <strong>alumnos</strong> (identificación por <code>codigo</code>). Para otros tipos se ejecuta como upsert estándar.</p>
        )}

        {headers.length > 0 && (
          <div className="mt-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm"><FileSpreadsheet className="inline h-4 w-4 mr-1" /> Vista previa ({rows.length} filas)</p>
              <Button onClick={onImport} className="bg-gold text-black hover:bg-gold/90">Importar {rows.length}</Button>
            </div>
            {missing.length > 0 && (
              <p className="text-xs text-[color:var(--danger)] mb-2">Faltan columnas requeridas: {missing.join(", ")}</p>
            )}
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-xs">
                <thead><tr className="border-b border-border bg-muted/40">
                  {headers.map((h) => <th key={h} className="px-2 py-1.5 text-left">{h}</th>)}
                </tr></thead>
                <tbody>
                  {rows.slice(0, 50).map((r, i) => (
                    <tr key={i} className="border-b border-border/60">
                      {headers.map((h) => <td key={h} className="px-2 py-1.5">{r[h]}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length > 50 && <p className="mt-2 text-xs text-muted-foreground">…y {rows.length - 50} filas más</p>}
          </div>
        )}

        {summary && (
          <div className="mt-6 grid gap-3 sm:grid-cols-4">
            <SumCard label="Creados" value={summary.inserted} tone="text-[color:var(--success)]" />
            <SumCard label="Actualizados" value={summary.updated} tone="text-gold" />
            <SumCard label="Omitidos" value={summary.skipped} tone="text-muted-foreground" />
            <SumCard label="Errores" value={summary.errors.length} tone="text-[color:var(--danger)]" />
            {summary.errors.length > 0 && (
              <div className="sm:col-span-4 rounded-lg border border-[color:var(--danger)]/40 bg-[color:var(--danger)]/5 p-3 text-xs">
                <p className="font-semibold mb-1">Detalle de errores</p>
                <ul className="space-y-0.5 max-h-40 overflow-y-auto">
                  {summary.errors.map((e, i) => (
                    <li key={i}>Fila {e.row}: {e.msg}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}

function SumCard({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="rounded-xl border border-border p-3">
      <p className="text-[11px] uppercase text-muted-foreground">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${tone ?? ""}`}>{value}</p>
    </div>
  );
}
