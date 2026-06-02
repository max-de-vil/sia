import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ControlFilters } from "@/components/control/ControlFilters";
import { controlMetrics, type AttendanceFilters } from "@/services/controlService";

type RightClass = "sin_riesgo" | "riesgo_ordinario" | "sin_ordinario" | "sin_extraordinario";

function classify(percent: number): RightClass {
  if (percent >= 90) return "sin_riesgo";
  if (percent >= 80) return "riesgo_ordinario";
  if (percent >= 65) return "sin_ordinario";
  return "sin_extraordinario";
}

const LABEL: Record<RightClass, { label: string; tone: any }> = {
  sin_riesgo: { label: "Sin riesgo", tone: "default" },
  riesgo_ordinario: { label: "Riesgo (ordinario)", tone: "secondary" },
  sin_ordinario: { label: "Sin derecho a ordinario", tone: "outline" },
  sin_extraordinario: { label: "Sin derecho a extraordinario", tone: "destructive" },
};

export default function ControlEvaluacion() {
  const [filters, setFilters] = useState<AttendanceFilters>({});
  const rows = useMemo(() =>
    controlMetrics.perStudent(filters)
      .map((s) => ({ ...s, klass: classify(s.percent) }))
      .sort((a, b) => a.percent - b.percent),
    [filters],
  );
  const totals = useMemo(() => controlMetrics.classifyRights(filters), [filters]);

  return (
    <div className="space-y-6">
      <ControlFilters value={filters} onChange={setFilters} fields={["carrera", "grupo", "grado", "turno"]} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Sin riesgo" value={totals.sinRiesgo} tone="text-[color:var(--success)]" />
        <Stat label="Riesgo ordinario" value={totals.riesgoOrdinario} tone="text-[color:var(--warning)]" />
        <Stat label="Sin ordinario" value={totals.sinOrdinario} tone="text-orange-500" />
        <Stat label="Sin extraordinario" value={totals.sinExtraordinario} tone="text-[color:var(--danger)]" />
      </div>

      <Card className="p-4">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Código</TableHead>
              <TableHead>Nombre</TableHead>
              <TableHead>Carrera</TableHead>
              <TableHead>Grupo</TableHead>
              <TableHead>%</TableHead>
              <TableHead>Clasificación</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.student.codigo}>
                <TableCell className="font-mono text-xs">{r.student.codigo}</TableCell>
                <TableCell>{r.student.nombre} {r.student.apellido_paterno}</TableCell>
                <TableCell>{r.student.carrera}</TableCell>
                <TableCell>{r.student.grupo}</TableCell>
                <TableCell>{r.percent}%</TableCell>
                <TableCell><Badge variant={LABEL[r.klass].tone}>{LABEL[r.klass].label}</Badge></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <Card className="p-5">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={`mt-3 text-3xl font-bold ${tone}`}>{value}</p>
    </Card>
  );
}
