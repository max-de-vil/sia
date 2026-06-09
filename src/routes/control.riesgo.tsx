import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ControlFilters } from "@/components/control/ControlFilters";
import { controlMetrics, type AttendanceFilters } from "@/services/controlService";

type Level = "alto" | "medio" | "bajo" | "sin_riesgo";

function levelOf(percent: number, consec: number): Level {
  if (percent < 80 || consec >= 3) return "alto";
  if (percent < 85) return "medio";
  if (percent < 90) return "bajo";
  return "sin_riesgo";
}

const LABEL: Record<Level, { label: string; tone: any }> = {
  alto: { label: "Alto", tone: "destructive" },
  medio: { label: "Medio", tone: "secondary" },
  bajo: { label: "Bajo", tone: "outline" },
  sin_riesgo: { label: "Sin riesgo", tone: "default" },
};

export default function ControlRiesgo() {
  const [filters, setFilters] = useState<AttendanceFilters>({});
  const rows = useMemo(() => {
    return controlMetrics
      .perStudent(filters)
      .map((s) => ({ ...s, level: levelOf(s.percent, s.consecutiveAbsences) }))
      .filter((s) => s.level !== "sin_riesgo")
      .sort((a, b) => a.percent - b.percent);
  }, [filters]);

  return (
    <div className="space-y-6">
      <ControlFilters value={filters} onChange={setFilters} fields={["carrera", "grupo", "grado", "turno", "from", "to"]} />
      <Card className="p-4">
        <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Código</TableHead>
              <TableHead>Nombre</TableHead>
              <TableHead>Carrera</TableHead>
              <TableHead>Grupo</TableHead>
              <TableHead>Asistencia</TableHead>
              <TableHead>Faltas consec.</TableHead>
              <TableHead>Tutor</TableHead>
              <TableHead>Parentesco</TableHead>
              <TableHead>Tel. tutor</TableHead>
              <TableHead>Riesgo</TableHead>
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
                <TableCell>{r.consecutiveAbsences}</TableCell>
                <TableCell>{r.student.tutor_nombre || <span className="text-muted-foreground">—</span>}</TableCell>
                <TableCell>{r.student.tutor_parentesco || <span className="text-muted-foreground">—</span>}</TableCell>
                <TableCell>{r.student.tutor_telefono || <span className="text-muted-foreground">—</span>}</TableCell>
                <TableCell><Badge variant={LABEL[r.level].tone}>{LABEL[r.level].label}</Badge></TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow><TableCell colSpan={10} className="text-center text-muted-foreground">Sin alumnos en riesgo bajo los filtros actuales.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
        </div>
      </Card>
    </div>
  );
}
