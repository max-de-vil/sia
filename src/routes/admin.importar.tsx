import { useState } from "react";

import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CSV_TEMPLATES, buildCsv, downloadCsv, type TemplateKey } from "@/utils/csvTemplates";
import { importRows, parseCsvFile, validateAgainstTemplate } from "@/services/csvService";

const KEYS: TemplateKey[] = ["alumnos", "profesores", "materias", "horarios", "grupos", "carreras"];

export default function ImportPage() {
  const [tpl, setTpl] = useState<TemplateKey>("alumnos");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [missing, setMissing] = useState<string[]>([]);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const r = await parseCsvFile(file);
      const v = validateAgainstTemplate(r.headers, tpl);
      setHeaders(r.headers);
      setRows(r.rows);
      setMissing(v.missing);
      if (v.missing.length) toast.warning(`Faltan columnas: ${v.missing.join(", ")}`);
      else toast.success(`${r.rows.length} filas listas para importar`);
    } catch (err: any) {
      toast.error(err?.message || "Error leyendo CSV");
    }
  }

  async function onImport() {
    if (missing.length) return toast.error("Corrige las columnas faltantes antes de importar");
    try {
      const res = await importRows(tpl, rows);
      toast.success(`${res.inserted} registros insertados`);
      if (res.errors.length) {
        toast.error(`${res.errors.length} errores`, {
          description: res.errors
            .slice(0, 3)
            .map((e: { row: number; msg: string }) => `Fila ${e.row}: ${e.msg}`)
            .join("\n"),
        });
      }
      setRows([]); setHeaders([]); setMissing([]);
    } catch (err: any) {
      toast.error(err?.message || "Error al importar");
    }
  }

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <h3 className="text-lg font-semibold flex items-center gap-2"><Download className="h-4 w-4 text-gold" /> Plantillas CSV</h3>
        <p className="text-sm text-muted-foreground mt-1">Descarga la plantilla con las columnas correctas.</p>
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
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="text-xs text-muted-foreground">Tipo de datos</label>
            <Select value={tpl} onValueChange={(v) => { setTpl(v as TemplateKey); setRows([]); setHeaders([]); setMissing([]); }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {KEYS.map((k) => <SelectItem key={k} value={k} className="capitalize">{k}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Archivo .csv</label>
            <input type="file" accept=".csv,text/csv" onChange={onFile} className="block w-full rounded-md border border-border bg-card px-3 py-2 text-sm file:mr-3 file:rounded file:border-0 file:bg-primary file:px-3 file:py-1 file:text-primary-foreground" />
          </div>
        </div>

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
      </Card>
    </div>
  );
}
