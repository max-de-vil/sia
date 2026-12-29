import { AssignmentList } from "@/components/scheduling/AssignmentList";
import { useScheduleSync } from "@/hooks/useScheduleSync";
import { useDbVersion } from "@/lib/dataStore";
import { idMaps } from "@/services/bootstrap";
import { Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { listMySubjects } from "@/services/teacherService";
import { db } from "@/lib/dataStore";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useState } from "react";

type Shift = "morning" | "afternoon";

/** Turno matutino: 07:00–14:00 · Turno vespertino: 14:00–21:00. */
const SHIFT_HOURS: Record<Shift, number[]> = {
  morning: Array.from({ length: 7 }, (_, i) => i + 7),
  afternoon: Array.from({ length: 7 }, (_, i) => i + 14),
};
const SHIFT_LABELS: Record<Shift, string> = { morning: "Turno Matutino", afternoon: "Turno Vespertino" };
const DAYS = ["lunes", "martes", "miércoles", "jueves", "viernes"];
const shiftOf = (time: string): Shift => (Number(time.slice(0, 2)) < 14 ? "morning" : "afternoon");

export default function TeacherCalendar() {
  const { user } = useAuth();
  const [shift, setShift] = useState<Shift>("morning");
  useDbVersion();
  useScheduleSync();
  if (!user) return null;
  const subjects = listMySubjects(user.code);
  const data = db();
  const schedules = data.schedules;
  const hours = SHIFT_HOURS[shift];

  const teacherId = idMaps.teacherIdByCode.get(user.code.toUpperCase());
  const assignments = data.schedulingReady
    ? data.assignments.filter(
        (a) =>
          a.teacher_id === teacherId &&
          a.current_revision_id !== null &&
          data.revisions.some((r) => r.id === a.current_revision_id && r.status === "confirmed") &&
          data.assignmentBlocks.some(
            (b) => b.revision_id === a.current_revision_id && shiftOf(b.start_time) === shift,
          ),
      )
    : [];
  const hasClassesInShift = subjects.some((s) =>
    schedules.some((sc) => sc.materia_clave === s.clave_materia && shiftOf(sc.hora_inicio) === shift),
  );

  return (
    <div className="teacher-calendar-page">
      <div className="teacher-page-intro">
        <div>
          <p className="teacher-eyebrow">Organización académica</p>
          <h2 className="teacher-glow-title">Horario</h2>
          <p>Consulta la distribución semanal de tus clases.</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:flex" role="group" aria-label="Turno">
        {(Object.keys(SHIFT_LABELS) as Shift[]).map((value) => (
          <Button
            key={value}
            type="button"
            variant={shift === value ? "default" : "outline"}
            aria-pressed={shift === value}
            onClick={() => setShift(value)}
          >
            {SHIFT_LABELS[value]}
          </Button>
        ))}
      </div>
      {assignments.length > 0 && <AssignmentList teacher items={assignments} />}
      {!hasClassesInShift && assignments.length === 0 && (
        <Card className="p-4 text-sm">
          No tienes horario asignado en el turno {shift === "morning" ? "matutino" : "vespertino"}.
        </Card>
      )}
      <Card className="overflow-x-auto p-4">
        <h3 className="mb-3 text-lg font-semibold">Horario semanal · {SHIFT_LABELS[shift]}</h3>
        <table className="w-full min-w-[720px] border-separate border-spacing-1 text-center text-sm">
          <thead><tr><th className="w-24 p-2 text-left">Horas</th>{DAYS.map(day=><th key={day} className="p-2 capitalize">{day}</th>)}</tr></thead>
          <tbody>{hours.map(hour=><tr key={hour}>
            <th className="whitespace-nowrap p-2 text-left">{String(hour).padStart(2,"0")}:00–{String(hour+1).padStart(2,"0")}:00</th>
            {DAYS.map(day=>{
              const item=subjects.flatMap(s=>schedules.filter(sc=>sc.materia_clave===s.clave_materia&&sc.dia===day&&Number(sc.hora_inicio.slice(0,2))<=hour&&Number(sc.hora_fin.slice(0,2))>hour).map(sc=>({s,sc})))[0];
              return <td key={day} className="min-w-28">
                {item ? <Link to={`/profesor/clase/${item.s.clave_materia}`} className="block min-h-16 rounded-xl border border-cyan-400/30 bg-cyan-500/10 p-2 text-left hover:bg-cyan-500/20">
                  <strong className="block text-xs">{item.s.nombre}</strong><span className="block text-[11px]">Grupo {item.s.grupo}</span><span className="block text-[11px] text-muted-foreground">{item.sc.aula}</span>
                </Link> : <div className="min-h-16 rounded-xl bg-muted/30"/>}
              </td>;
            })}
          </tr>)}</tbody>
        </table>
      </Card>
    </div>
  );
}
