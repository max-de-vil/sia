import { displaySubjectCode } from "@/services/assignmentService";
import { useState } from "react";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Download, FileSpreadsheet } from "lucide-react";
import { ControlFilters } from "@/components/control/ControlFilters";
import { controlMetrics, type AttendanceFilters } from "@/services/controlService";
import { exportCSV, exportXLSX } from "@/services/exportService";
import { db } from "@/lib/dataStore";

type ReportKey = "institucional" | "carrera" | "grupo" | "grado" | "alumno" | "materia" | "riesgo";

const REPORTS: { key: ReportKey; label: string; desc: string }[] = [
  { key: "institucional", label: "Institucional", desc: "Resumen general con KPIs y promedio." },
  { key: "carrera", label: "Por carrera", desc: "Promedio de asistencia agrupado por carrera." },
  { key: "grupo", label: "Por grupo", desc: "Promedio agrupado por grupo." },
  { key: "grado", label: "Por grado", desc: "Promedio por semestre/grado." },
  { key: "alumno", label: "Por alumno", desc: "Asistencia, faltas y standing por alumno." },
  { key: "materia", label: "Por materia", desc: "Promedio, faltas e inscritos por materia." },
  { key: "riesgo", label: "Alumnos en riesgo", desc: "Alumnos con asistencia <90%." },
];

function buildRows(key: ReportKey, f: AttendanceFilters): Record<string, unknown>[] {
  const per = controlMetrics.perStudent(f);
  if (key === "institucional") {
    const o = controlMetrics.overview(f);
    return [o as unknown as Record<string, unknown>];
  }
  if (key === "alumno") {
    return per.map((s) => ({
      codigo: s.student.codigo,
      nombre:
        `${s.student.nombre} ${s.student.apellido_paterno} ${s.student.apellido_materno}`.trim(),
      carrera: s.student.carrera,
      grupo: s.student.grupo,
      grado: s.student.grado,
      turno: s.student.turno,
      asistencias: s.asistencias,
      faltas: s.faltas,
      justificadas: s.justificadas,
      total: s.total,
      porcentaje: s.percent,
      standing: s.standing,
    }));
  }
  if (key === "materia") {
    return controlMetrics.perSubject(f).map((m) => ({
      clave: displaySubjectCode(m.subject),
      materia: m.subject.nombre,
      profesor: m.profesor,
      grupo: m.grupo,
      inscritos: m.inscritos,
      faltas: m.faltas,
      promedio: m.promedio,
      en_riesgo: m.riesgo,
    }));
  }
  if (key === "riesgo") {
    return per
      .filter((s) => s.percent < 90)
      .map((s) => ({
        codigo: s.student.codigo,
        nombre: `${s.student.nombre} ${s.student.apellido_paterno}`,
        carrera: s.student.carrera,
        grupo: s.student.grupo,
        porcentaje: s.percent,
        faltas_consecutivas: s.consecutiveAbsences,
      }));
  }
  // Agrupados (carrera/grupo/grado)
  const groupBy: (s: (typeof per)[number]) => string =
    key === "carrera"
      ? (s) => s.student.carrera
      : key === "grupo"
        ? (s) => s.student.grupo
        : (s) => String(s.student.grado);
  const buckets = new Map<string, { total: number; asis: number; n: number }>();
  for (const s of per) {
    const k = groupBy(s) || "—";
    const cur = buckets.get(k) ?? { total: 0, asis: 0, n: 0 };
    cur.total += s.total;
    cur.asis += s.asistencias;
    cur.n++;
    buckets.set(k, cur);
  }
  return [...buckets.entries()].map(([k, v]) => ({
    [key]: k,
    alumnos: v.n,
    asistencias: v.asis,
    registros: v.total,
    promedio: v.total === 0 ? 0 : Math.round((v.asis / v.total) * 100),
  }));
}

export default function ControlReportes() {
  const [filters, setFilters] = useState<AttendanceFilters>({});

  const handle = (key: ReportKey, format: "csv" | "xlsx") => {
    const rows = buildRows(key, filters);
    const stamp = new Date().toISOString().slice(0, 10);
    const name = `reporte_${key}_${stamp}`;
    if (format === "csv") exportCSV(`${name}.csv`, rows);
    else exportXLSX(`${name}.xlsx`, { [key]: rows });
  };

  const handleFull = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    const sheets: Record<string, Record<string, unknown>[]> = {};
    for (const r of REPORTS) sheets[r.label] = buildRows(r.key, filters);
    exportXLSX(`reporte_completo_${stamp}.xlsx`, sheets);
  };

  return (
    <div className="space-y-6">
      <ControlFilters value={filters} onChange={setFilters} />

      <div className="flex justify-end">
        <Button onClick={handleFull} className="gap-2">
          <FileSpreadsheet className="h-4 w-4" /> Exportar reporte completo (XLSX)
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {REPORTS.map((r) => (
          <motion.div key={r.key} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
            <Card className="p-5">
              <h3 className="text-base font-semibold">{r.label}</h3>
              <p className="mt-1 text-xs text-muted-foreground">{r.desc}</p>
              <div className="mt-4 flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handle(r.key, "csv")}
                  className="gap-1"
                >
                  <Download className="h-3 w-3" /> CSV
                </Button>
                <Button size="sm" onClick={() => handle(r.key, "xlsx")} className="gap-1">
                  <Download className="h-3 w-3" /> XLSX
                </Button>
              </div>
            </Card>
          </motion.div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Total alumnos registrados: {db().students.length}
      </p>
    </div>
  );
}
