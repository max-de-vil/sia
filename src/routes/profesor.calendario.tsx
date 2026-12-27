import { AssignmentList } from "@/components/scheduling/AssignmentList";
import { useScheduleSync } from "@/hooks/useScheduleSync";
import { useDbVersion } from "@/lib/dataStore";
import { idMaps } from "@/services/bootstrap";
import { revisionApplies } from "@/utils/scheduleRules";
import { Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { listMySubjects } from "@/services/teacherService";
import { db } from "@/lib/dataStore";
import { weekDates } from "@/utils/dateFmt";
import { Card } from "@/components/ui/card";

export default function TeacherCalendar() {
  const { user } = useAuth();
  useDbVersion();
  useScheduleSync();
  if (!user) return null;
  const subjects = listMySubjects(user.code);
  const schedules = db().schedules;
  const days = weekDates();

  return (
    <div className="teacher-calendar-page">
      <div className="teacher-page-intro">
        <div>
          <p className="teacher-eyebrow">Organización académica</p>
          <h2 className="teacher-glow-title">Horario</h2>
          <p>Consulta la distribución semanal de tus clases.</p>
        </div>
      </div>
      {db().schedulingReady && (
        <AssignmentList
          teacher
          items={db().assignments.filter(
            (a) =>
              a.teacher_id === idMaps.teacherIdByCode.get(user.code.toUpperCase()) &&
              db().revisions.some(
                (r) =>
                  r.assignment_id === a.id &&
                  ["pending_teacher", "agreed", "changes_requested"].includes(r.status),
              ),
          )}
        />
      )}
      <div className="grid gap-3 lg:grid-cols-6 md:grid-cols-3 sm:grid-cols-2">
        {days.map((d) => {
          const list = subjects
            .flatMap((s) =>
              schedules
                .filter(
                  (sc) =>
                    sc.materia_clave === s.clave_materia &&
                    sc.dia === d.key &&
                    revisionApplies(
                      sc.effective_from,
                      sc.effective_to,
                      d.date.toISOString().slice(0, 10),
                    ),
                )
                .map((sc) => ({ s, sc })),
            )
            .sort((a, b) => a.sc.hora_inicio.localeCompare(b.sc.hora_inicio));

          return (
            <Card key={d.key} className="p-4">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">{d.label}</p>
              <div className="mt-3 space-y-2">
                {list.length === 0 && <p className="text-xs text-muted-foreground">Libre</p>}
                {list.map(({ s, sc }) => (
                  <Link
                    key={s.clave_materia + sc.hora_inicio}
                    to={`/profesor/clase/${s.clave_materia}`}
                    className="block rounded-lg border border-border bg-card p-2 hover:border-gold"
                  >
                    <p className="text-xs font-semibold leading-tight">{s.nombre}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {sc.hora_inicio}–{sc.hora_fin} · {sc.aula}
                    </p>
                    <p className="text-[11px] text-muted-foreground">Grupo {s.grupo}</p>
                  </Link>
                ))}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
