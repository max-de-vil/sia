import { resolveSubjectReference, displaySubjectCode } from "@/services/assignmentService";
import { useSearchParams } from "react-router-dom";
import { AlertTriangle, Check, X, Minus } from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import { historyForStudent, listMySubjects } from "@/services/studentService";
import { fmtDate } from "@/utils/dateFmt";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { AttendanceStatus } from "@/types";

export default function HistorialPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedReference = searchParams.get("materia");
  const subjectCode = selectedReference
    ? resolveSubjectReference(selectedReference)?.clave_materia || selectedReference
    : null;
  if (!user) return null;

  const all = historyForStudent(user.code);
  const subjects = listMySubjects(user.code);
  const visibleSubjects = subjectCode
    ? subjects.filter((subject) => subject.clave_materia === subjectCode)
    : subjects;

  function setFilter(value: string) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (value === "all") next.delete("materia");
      else next.set("materia", value);
      return next;
    });
  }

  return (
    <div className="space-y-5">
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">Historial de asistencia</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Consulta tus asistencias, faltas y justificantes por materia.
            </p>
          </div>
          <select
            aria-label="Filtrar materia"
            value={subjectCode ?? "all"}
            onChange={(event) => setFilter(event.target.value)}
            className="h-10 max-w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
          >
            <option value="all">Todas las materias</option>
            {subjects.map((subject) => (
              <option key={subject.clave_materia} value={subject.clave_materia}>
                {subject.nombre} · Grupo {subject.grupo} · {subject.period_name || "Legado"}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {visibleSubjects.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          {subjectCode
            ? "No se encontró la materia seleccionada."
            : "No tienes materias inscritas."}
        </Card>
      ) : (
        visibleSubjects.map((subject) => {
          const records = all
            .filter((record) => record.materia_clave === subject.clave_materia)
            .sort((a, b) => b.fecha.localeCompare(a.fecha));
          const total = records.length;
          const attended = records.filter((record) => record.estado !== "falta").length;
          const absences = records.filter((record) => record.estado === "falta").length;
          const justified = records.filter((record) => record.estado === "justificada").length;
          const percent = total ? Math.round((attended / total) * 100) : 0;
          const chronological = [...records].sort((a, b) => a.fecha.localeCompare(b.fecha));
          let consecutiveAbsences = 0;
          let maxConsecutiveAbsences = 0;
          for (const record of chronological) {
            consecutiveAbsences = record.estado === "falta" ? consecutiveAbsences + 1 : 0;
            maxConsecutiveAbsences = Math.max(maxConsecutiveAbsences, consecutiveAbsences);
          }
          const atRisk = total > 0 && (percent < 80 || maxConsecutiveAbsences >= 3);

          return (
            <Card key={subject.clave_materia} className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/70 px-5 py-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-bold">{subject.nombre}</h3>
                    {atRisk && (
                      <Badge className="gap-1 border border-amber-400/30 bg-amber-500/15 text-amber-300">
                        <AlertTriangle className="h-3.5 w-3.5" /> En riesgo
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {displaySubjectCode(subject)} · {total} sesiones registradas
                    {atRisk ? " · Revisa tus faltas para evitar problemas de acreditación." : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <Summary
                    label="Asistencias"
                    value={String(attended - justified)}
                    tone="text-emerald-300"
                  />
                  <Summary label="Faltas" value={String(absences)} tone="text-rose-300" />
                  <Summary label="Justificadas" value={String(justified)} tone="text-amber-300" />
                  <Summary label="Total" value={String(total)} tone="text-slate-100" />
                  <Summary
                    label="Porcentaje"
                    value={total ? percent + "%" : "—"}
                    tone={atRisk ? "text-amber-300" : "text-cyan-300"}
                  />
                </div>
              </div>

              {records.length === 0 ? (
                <p className="px-5 py-7 text-sm text-muted-foreground">
                  Todavía no hay asistencias registradas para esta materia.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border/70 bg-muted/20 text-xs uppercase tracking-wide text-muted-foreground">
                        <th className="sticky left-0 z-10 min-w-28 bg-card px-4 py-3 text-left">
                          Alumno
                        </th>
                        {records.map((record) => (
                          <th
                            key={record.id}
                            className="min-w-20 px-3 py-3 text-center whitespace-nowrap"
                          >
                            {fmtDate(record.fecha)}
                          </th>
                        ))}
                        <th className="min-w-20 px-3 py-3 text-center">Total</th>
                        <th className="min-w-20 px-3 py-3 text-center">%</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b border-border/50">
                        <th className="sticky left-0 z-10 bg-card px-4 py-4 text-left font-semibold">
                          Mi asistencia
                        </th>
                        {records.map((record) => (
                          <td key={record.id} className="px-3 py-4 text-center">
                            <StatusMark status={record.estado} />
                          </td>
                        ))}
                        <td className="px-3 py-4 text-center font-bold tabular-nums">
                          {attended}/{total}
                        </td>
                        <td
                          className={`px-3 py-4 text-center font-bold tabular-nums ${atRisk ? "text-amber-300" : "text-emerald-300"}`}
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

function Summary({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="min-w-[76px] rounded-lg border border-border/60 bg-background/35 px-3 py-2">
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className={`mt-0.5 text-base font-bold tabular-nums ${tone}`}>{value}</div>
    </div>
  );
}

function StatusMark({ status }: { status: AttendanceStatus }) {
  if (status === "asistencia")
    return (
      <span
        title="Asistencia"
        aria-label="Asistencia"
        className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300"
      >
        <Check className="h-4 w-4" />
      </span>
    );
  if (status === "falta")
    return (
      <span
        title="Falta"
        aria-label="Falta"
        className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500/15 text-rose-300"
      >
        <X className="h-4 w-4" />
      </span>
    );
  return (
    <span
      title="Justificada"
      aria-label="Justificada"
      className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-300"
    >
      <Minus className="h-4 w-4" />
    </span>
  );
}

export function EstadoBadge({ e }: { e: AttendanceStatus }) {
  const config = {
    asistencia: {
      label: "Asistencia",
      className: "bg-emerald-500/15 text-emerald-300",
      icon: Check,
    },
    falta: { label: "Falta", className: "bg-rose-500/15 text-rose-300", icon: X },
    justificada: { label: "Justificada", className: "bg-amber-500/15 text-amber-300", icon: Minus },
  }[e];
  const Icon = config.icon;
  return (
    <Badge className={`inline-flex items-center gap-1 border-0 ${config.className}`}>
      <Icon className="h-3 w-3" /> {config.label}
    </Badge>
  );
}
