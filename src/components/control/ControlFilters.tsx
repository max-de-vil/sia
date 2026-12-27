import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { db } from "@/lib/dataStore";
import type { AttendanceFilters } from "@/services/controlService";

interface Props {
  value: AttendanceFilters;
  onChange: (v: AttendanceFilters) => void;
  fields?: Array<keyof AttendanceFilters>;
}

const ALL = "__all__";

export function ControlFilters({ value, onChange, fields }: Props) {
  const d = db();
  const has = (k: keyof AttendanceFilters) => !fields || fields.includes(k);
  const set = <K extends keyof AttendanceFilters>(k: K, v: AttendanceFilters[K] | undefined) =>
    onChange({ ...value, [k]: v });
  const sel = (v: string | undefined) => v ?? ALL;
  const fromSel = (v: string) => (v === ALL ? undefined : v);

  return (
    <Card className="p-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {has("from") && (
          <div>
            <label className="text-[11px] uppercase text-muted-foreground">Desde</label>
            <Input
              type="date"
              value={value.from ?? ""}
              onChange={(e) => set("from", e.target.value || undefined)}
            />
          </div>
        )}
        {has("to") && (
          <div>
            <label className="text-[11px] uppercase text-muted-foreground">Hasta</label>
            <Input
              type="date"
              value={value.to ?? ""}
              onChange={(e) => set("to", e.target.value || undefined)}
            />
          </div>
        )}
        {has("carrera") && (
          <FilterSelect
            label="Carrera"
            value={sel(value.carrera)}
            onChange={(v) => set("carrera", fromSel(v))}
            options={d.carreras.map((c) => ({ value: c.clave, label: c.clave }))}
          />
        )}
        {has("grupo") && (
          <FilterSelect
            label="Grupo"
            value={sel(value.grupo)}
            onChange={(v) => set("grupo", fromSel(v))}
            options={[...new Set(d.grupos.map((g) => g.grupo))].map((g) => ({
              value: g,
              label: g,
            }))}
          />
        )}
        {has("grado") && (
          <FilterSelect
            label="Grado"
            value={value.grado ? String(value.grado) : ALL}
            onChange={(v) => set("grado", v === ALL ? undefined : Number(v))}
            options={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => ({
              value: String(n),
              label: String(n),
            }))}
          />
        )}
        {has("turno") && (
          <FilterSelect
            label="Turno"
            value={sel(value.turno)}
            onChange={(v) => set("turno", fromSel(v) as AttendanceFilters["turno"])}
            options={[
              { value: "matutino", label: "Matutino" },
              { value: "vespertino", label: "Vespertino" },
            ]}
          />
        )}
        {has("profesor") && (
          <FilterSelect
            label="Profesor"
            value={sel(value.profesor)}
            onChange={(v) => set("profesor", fromSel(v))}
            options={d.teachers.map((t) => ({
              value: t.codigo,
              label: `${t.nombre} ${t.apellido_paterno}`,
            }))}
          />
        )}
        {has("materia") && (
          <FilterSelect
            label="Materia"
            value={sel(value.materia)}
            onChange={(v) => set("materia", fromSel(v))}
            options={d.subjects.map((s) => ({
              value: s.clave_materia,
              label: `${s.nombre} · Grupo ${s.grupo} · ${s.period_name || "Legado"}`,
            }))}
          />
        )}
      </div>
      <div className="mt-3 flex justify-end">
        <button onClick={() => onChange({})} className="text-xs text-muted-foreground underline">
          Limpiar filtros
        </button>
      </div>
    </Card>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div>
      <label className="text-[11px] uppercase text-muted-foreground">{label}</label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger>
          <SelectValue placeholder="Todos" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>Todos</SelectItem>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
