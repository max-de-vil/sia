import { displaySubjectCode } from "@/services/assignmentService";
import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ControlFilters } from "@/components/control/ControlFilters";
import { controlMetrics, type AttendanceFilters } from "@/services/controlService";

export default function ControlMaterias() {
  const [filters, setFilters] = useState<AttendanceFilters>({});
  const rows = useMemo(
    () => controlMetrics.perSubject(filters).sort((a, b) => a.promedio - b.promedio),
    [filters],
  );

  return (
    <div className="space-y-6">
      <ControlFilters
        value={filters}
        onChange={setFilters}
        fields={["carrera", "grupo", "grado", "turno", "profesor", "materia"]}
      />
      <Card className="p-4">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Clave</TableHead>
              <TableHead>Materia</TableHead>
              <TableHead>Profesor</TableHead>
              <TableHead>Grupo</TableHead>
              <TableHead>Inscritos</TableHead>
              <TableHead>Faltas</TableHead>
              <TableHead>Promedio</TableHead>
              <TableHead>En riesgo</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.subject.clave_materia}>
                <TableCell className="font-mono text-xs">{displaySubjectCode(r.subject)}</TableCell>
                <TableCell>{r.subject.nombre}</TableCell>
                <TableCell>{r.profesor}</TableCell>
                <TableCell>{r.grupo || "—"}</TableCell>
                <TableCell>{r.inscritos}</TableCell>
                <TableCell>{r.faltas}</TableCell>
                <TableCell>
                  <Badge
                    variant={
                      r.promedio >= 80 ? "default" : r.promedio >= 65 ? "secondary" : "destructive"
                    }
                  >
                    {r.promedio}%
                  </Badge>
                </TableCell>
                <TableCell>{r.riesgo}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
