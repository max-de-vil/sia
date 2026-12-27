import { displaySubjectCode } from "@/services/assignmentService";
import { AlertTriangle, Check, Minus, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { historyForStudent, statsForStudent } from "@/services/studentService";
import { standingFor } from "@/utils/attendanceRules";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { AttendanceStatus } from "@/types";

export default function MateriasPage() {
  const { user } = useAuth();
  if (!user) return null;

  const stats = statsForStudent(user.code);
  const allAttendance = historyForStudent(user.code);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Mis materias</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Consulta las fechas y el estado de tus asistencias en cada materia.
        </p>
      </div>

      {stats.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          Aún no tienes materias inscritas.
        </Card>
      ) : (
        stats.map(({ subject, percent, asistencias, faltas, justificadas, total, schedule }) => {
          const records = allAttendance
            .filter((record) => record.materia_clave === subject.clave_materia)
            .sort((a, b) => a.fecha.localeCompare(b.fecha));
          const consecutive = [...records].sort((a, b) => a.fecha.localeCompare(b.fecha));
          let run = 0;
          let maxRun = 0;
          for (const record of consecutive) {
            run = record.estado === "falta" ? run + 1 : 0;
            maxRun = Math.max(maxRun, run);
          }
          const atRisk = total > 0 && (percent < 80 || maxRun >= 3);
          const standing = standingFor(percent);

          return (
            <Card key={subject.clave_materia} className="overflow-hidden">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/70 px-5 py-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-bold">{subject.nombre}</h3>
                    {atRisk && (
                      <Badge className="inline-flex items-center gap-1 border border-amber-400/30 bg-amber-500/15 text-amber-300">
                        <AlertTriangle className="h-3.5 w-3.5" /> En riesgo
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {displaySubjectCode(subject)} ·{" "}
                    {subject.grupo ? `Grupo ${subject.grupo}` : "Materia inscrita"}
                    {schedule.length
                      ? ` · ${schedule
                          .map((item) => item.dia)
                          .filter((day, index, days) => days.indexOf(day) === index)
                          .join(", ")}`
                      : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Metric label="Asistencias" value={asistencias} tone="text-emerald-300" />
                  <Metric label="Faltas" value={faltas} tone="text-rose-300" />
                  <Metric label="Justificadas" value={justificadas} tone="text-amber-300" />
                  <Metric label="Total" value={total} tone="text-slate-100" />
                  <Metric
                    label="Porcentaje"
                    value={total ? `${percent}%` : "—"}
                    tone={atRisk ? "text-amber-300" : standing.color}
                  />
                </div>
              </div>

              {records.length === 0 ? (
                <p className="px-5 py-6 text-sm text-muted-foreground">
                  Todavía no hay asistencias registradas para esta materia.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border/70 bg-muted/20 text-xs uppercase tracking-wide text-muted-foreground">
                        <th className="sticky left-0 z-10 min-w-32 bg-card px-4 py-3 text-left">
                          Mi asistencia
                        </th>
                        {records.map((record) => (
                          <th
                            key={record.id}
                            className="min-w-20 whitespace-nowrap px-3 py-3 text-center"
                          >
                            {formatShortDate(record.fecha)}
                          </th>
                        ))}
                        <th className="min-w-20 px-3 py-3 text-center">Total</th>
                        <th className="min-w-16 px-3 py-3 text-center">%</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b border-border/50">
                        <th className="sticky left-0 z-10 bg-card px-4 py-4 text-left font-semibold">
                          Asistencia
                        </th>
                        {records.map((record) => (
                          <td key={record.id} className="px-3 py-3 text-center">
                            <StatusMark status={record.estado} />
                          </td>
                        ))}
                        <td className="px-3 py-3 text-center font-bold tabular-nums">
                          {asistencias + justificadas}/{total}
                        </td>
                        <td
                          className={`px-3 py-3 text-center font-bold tabular-nums ${atRisk ? "text-amber-300" : "text-emerald-300"}`}
                        >
                          {percent}%
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          );
        })
      )}
    </div>
  );
}

function formatShortDate(date: string) {
  const [year, month, day] = date.slice(0, 10).split("-");
  return `${day}/${month}`;
}

function Metric({ label, value, tone }: { label: string; value: number | string; tone: string }) {
  return (
    <div className="min-w-[76px] rounded-lg border border-border/60 bg-background/35 px-3 py-2 text-center">
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className={`mt-0.5 text-base font-bold tabular-nums ${tone}`}>{value}</div>
    </div>
  );
}

function StatusMark({ status }: { status: AttendanceStatus }) {
  const config = {
    asistencia: { label: "Asistencia", icon: Check, className: "text-emerald-300" },
    falta: { label: "Falta", icon: X, className: "text-rose-300" },
    justificada: { label: "Justificada", icon: Minus, className: "text-amber-300" },
  }[status];
  const Icon = config.icon;
  return (
    <span
      title={config.label}
      aria-label={config.label}
      className={`mx-auto flex h-8 w-8 items-center justify-center rounded-lg ${config.className}`}
    >
      <Icon className="h-4 w-4" />
    </span>
  );
}
