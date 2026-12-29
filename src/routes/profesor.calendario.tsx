import { useScheduleSync } from "@/hooks/useScheduleSync";
import { useDbVersion } from "@/lib/dataStore";
import { Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { listMySubjects } from "@/services/teacherService";
import { db } from "@/lib/dataStore";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { toast } from "sonner";
import { FileDown } from "lucide-react";
import { commonPeriod, formatNombre } from "@/services/hojaMembretadaService";
import { buildHojaMembretadaPdf } from "@/services/hojaMembretadaPdf";
import { downloadPdf, type TimetableRow } from "@/services/schedulePdfService";
import { DAYS as BLOCK_DAYS } from "@/types/scheduling";
import { idMaps } from "@/services/bootstrap";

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
  const [generating, setGenerating] = useState(false);
  useDbVersion();
  useScheduleSync();
  if (!user) return null;
  const subjects = listMySubjects(user.code);
  const data = db();
  const schedules = data.schedules;
  const hours = SHIFT_HOURS[shift];

  const hasClassesInShift = subjects.some((s) =>
    schedules.some((sc) => sc.materia_clave === s.clave_materia && shiftOf(sc.hora_inicio) === shift),
  );

  async function descargarHoja() {
    if (!user || generating) return;
    // Nombre del profesor que solicita el documento, tomado de la base de datos.
    const teacher = db().teachers.find((t) => t.codigo.toUpperCase() === user.code.toUpperCase());
    const teacherName = teacher
      ? formatNombre(teacher.nombre, teacher.apellido_paterno, teacher.apellido_materno)
      : formatNombre(user.name);
    if (!teacherName) return void toast.error("No se encontró tu nombre en el sistema.");
    setGenerating(true);
    try {
      // Clases confirmadas del profesor, igual que en Administración › Horarios.
      const d = db();
      const teacherId = idMaps.teacherIdByCode.get(user.code.toUpperCase());
      const rows: TimetableRow[] = d.assignments
        .filter((a) => a.teacher_id === teacherId && a.active)
        .flatMap((a) => {
          const r = d.revisions.find((x) => x.id === a.current_revision_id && x.status === "confirmed");
          if (!r) return [];
          const group = d.rawGroups.find((g) => g.id === a.group_id);
          return d.assignmentBlocks
            .filter((b) => b.revision_id === r.id)
            .map((b) => {
              const subject = d.catalog.find((s) => s.id === (b.subject_id || a.subject_id));
              return {
              subject: subject?.name || "Materia",
              code: subject?.code || "Sin CRN",
              group: group?.name || "Por verificar",
              semester: subject?.semester || group?.semester || 0,
              day: BLOCK_DAYS[b.day_of_week],
              start: b.start_time.slice(0, 5),
              end: b.end_time.slice(0, 5),
              room: b.classroom || "Por verificar",
              period: d.periods.find((p) => p.id === a.academic_period_id)?.name || "Calendario",
              };
            });
        });
      const bytes = await buildHojaMembretadaPdf({ teacherName, rows, period: commonPeriod(rows) });
      const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(new Date());
      downloadPdf(bytes, `Horario_${user.code}_${today}.pdf`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo generar el documento.");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="teacher-calendar-page">
      <div className="teacher-page-intro flex-wrap">
        <div>
          <p className="teacher-eyebrow">Organización académica</p>
          <h2 className="teacher-glow-title">Horario</h2>
          <p>Consulta la distribución semanal de tus clases.</p>
        </div>
        <Button type="button" variant="outline" className="w-full sm:w-auto" disabled={generating} onClick={() => void descargarHoja()}>
          <FileDown className="mr-2 h-4 w-4" />
          {generating ? "Generando…" : "Hoja de horario"}
        </Button>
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
      {!hasClassesInShift && (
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
