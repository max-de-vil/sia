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

export default function TeacherCalendar() {
  const { user } = useAuth();
  useDbVersion();
  useScheduleSync();
  if (!user) return null;
  const [shift, setShift] = useState<"morning" | "afternoon">("morning");
  const subjects = listMySubjects(user.code);
  const schedules = db().schedules;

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
              a.current_revision_id !== null &&
              db().revisions.some(
                (r) => r.id === a.current_revision_id && r.status === "confirmed",
              ),
          )}
        />
      )}
      {(!db().schedulingReady || !db().assignments.some(a=>a.teacher_id===idMaps.teacherIdByCode.get(user.code.toUpperCase()) && db().rawGroups.find(g=>g.id===a.group_id)?.shift===shift)) && <Card className="p-4 text-sm">No tienes horario asignado en el turno {shift === "morning" ? "matutino" : "vespertino"}.</Card>}\n      <Card className="overflow-x-auto p-4">
        <h3 className="mb-3 text-lg font-semibold">Horario semanal</h3>
        <table className="w-full min-w-[720px] border-separate border-spacing-1 text-center text-sm">
          <thead><tr><th className="w-24 p-2 text-left">Horas</th>{["lunes","martes","miércoles","jueves","viernes"].map(day=><th key={day} className="p-2 capitalize">{day}</th>)}</tr></thead>
          <tbody>{Array.from({length:14},(_,i)=>i+7).map(hour=><tr key={hour}>
            <th className="whitespace-nowrap p-2 text-left">{String(hour).padStart(2,"0")}:00–{String(hour+1).padStart(2,"0")}:00</th>
            {["lunes","martes","miércoles","jueves","viernes"].map(day=>{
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
