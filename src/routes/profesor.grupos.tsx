import { createFileRoute } from "@tanstack/react-router";
import { useAuth } from "@/context/AuthContext";
import { listMySubjects, studentsInSubject } from "@/services/teacherService";
import { db } from "@/mock/store";
import { pct, standingFor } from "@/utils/attendanceRules";
import { Card } from "@/components/ui/card";
import { AlertTriangle } from "lucide-react";

export const Route = createFileRoute("/profesor/grupos")({
  component: GruposRiesgo,
});

function GruposRiesgo() {
  const { user } = useAuth();
  if (!user) return null;
  const data = db();
  const subjects = listMySubjects(user.code);

  const rows = subjects.flatMap((subject) => {
    return studentsInSubject(subject.clave_materia).map((s) => {
      const recs = data.attendance.filter((a) => a.alumno_codigo === s.codigo && a.materia_clave === subject.clave_materia);
      const ok = recs.filter((r) => r.estado !== "falta").length;
      const p = pct(ok, recs.length);
      return { subject, student: s, percent: p, total: recs.length };
    });
  }).filter((r) => r.percent < 80).sort((a, b) => a.percent - b.percent);

  return (
    <Card className="p-6">
      <div className="mb-4 flex items-center gap-2">
        <AlertTriangle className="h-5 w-5 text-[color:var(--warning)]" />
        <h3 className="text-lg font-semibold">Alumnos con asistencia &lt; 80%</h3>
      </div>
      {rows.length === 0 && <p className="text-sm text-muted-foreground">¡Todos tus alumnos están en buen estado!</p>}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase text-muted-foreground border-b border-border">
              <th className="py-2 pr-4">Alumno</th>
              <th className="py-2 pr-4">Materia</th>
              <th className="py-2 pr-4">Asistencia</th>
              <th className="py-2 pr-4">Estado</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const st = standingFor(r.percent);
              return (
                <tr key={r.student.codigo + r.subject.clave_materia} className="border-b border-border/60">
                  <td className="py-2 pr-4">{r.student.nombre} {r.student.apellido_paterno} <span className="text-xs text-muted-foreground">· {r.student.codigo}</span></td>
                  <td className="py-2 pr-4">{r.subject.nombre}</td>
                  <td className={`py-2 pr-4 font-semibold ${st.color}`}>{r.percent}%</td>
                  <td className="py-2 pr-4"><span className={`rounded-full px-2 py-0.5 text-xs ${st.bg} ${st.color}`}>{st.label}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
