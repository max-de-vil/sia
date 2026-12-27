import { useMemo, useState } from "react";
import { db, useDbVersion } from "@/lib/dataStore";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Choice } from "./Choice";
import { AssignmentEditor } from "./AssignmentEditor";
import { DAYS } from "@/types/scheduling";
import type { AssignmentDraft, ScheduleBlock } from "@/types/scheduling";
import { idMaps } from "@/services/bootstrap";

const weekdays = ["monday", "tuesday", "wednesday", "thursday", "friday"] as const;
const hours = Array.from({ length: 14 }, (_, i) => i + 7);
const keyOf = (day: string, hour: number) => `${day}|${String(hour).padStart(2, "0")}:00`;
const blockFor = (day: typeof weekdays[number], hour: number): ScheduleBlock => ({
  day_of_week: day, start_time: `${String(hour).padStart(2, "0")}:00`,
  end_time: `${String(hour + 1).padStart(2, "0")}:00`, classroom_id: "",
});

export function WeeklyScheduleEditor() {
  useDbVersion();
  const data = db();
  const [teacher, setTeacher] = useState("");
  const [period, setPeriod] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [draft, setDraft] = useState<AssignmentDraft | null>(null);
  const teacherOptions = data.teachers.map(t => ({
    value: idMaps.teacherIdByCode.get(t.codigo.toUpperCase()) || "",
    label: `${t.nombre} ${t.apellido_paterno} · ${t.codigo}`,
  })).filter(x => x.value);
  const periodOptions = data.periods.map(p => ({ value: p.id, label: `${p.code} · ${p.name}` }));
  const occupied = useMemo(() => {
    const result = new Map<string, { title: string; group: string; room: string; assignmentId: string }>();
    for (const a of data.assignments.filter(x => x.teacher_id === teacher && x.academic_period_id === period && x.active)) {
      const revision = data.revisions.find(r => r.id === a.current_revision_id && r.status === "confirmed");
      if (!revision) continue;
      const subject = data.catalog.find(s => s.id === a.subject_id);
      const group = data.rawGroups.find(g => g.id === a.group_id);
      for (const b of data.assignmentBlocks.filter(x => x.revision_id === revision.id)) {
        const start = Number(b.start_time.slice(0, 2));
        const end = Number(b.end_time.slice(0, 2));
        for (let hour = start; hour < end; hour++) {
          result.set(keyOf(b.day_of_week, hour), {
            title: subject?.name || "Materia",
            group: group?.name || "Grupo",
            room: b.classroom || "",
            assignmentId: a.id,
          });
        }
      }
    }
    return result;
  }, [data, teacher, period]);
  function toggle(day: typeof weekdays[number], hour: number) {
    const key = keyOf(day, hour);
    if (occupied.has(key)) return;
    setSelected(prev => prev.includes(key) ? prev.filter(x => x !== key) : [...prev, key]);
  }
  function startDraft() {
    const blocks = selected.map(key => {
      const [day, time] = key.split("|");
      return blockFor(day as typeof weekdays[number], Number(time.slice(0, 2)));
    }).sort((a,b) => weekdays.indexOf(a.day_of_week as typeof weekdays[number]) - weekdays.indexOf(b.day_of_week as typeof weekdays[number]) || a.start_time.localeCompare(b.start_time));
    const p = data.periods.find(x => x.id === period);
    const now = new Date();
    const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
    const effectiveFrom = p?.starts_on && p.starts_on > today ? p.starts_on : today;
    setDraft({ expectedVersion: 0, subjectId: "", groupId: "", teacherId: teacher, periodId: period,
      effectiveFrom, note: "", blocks });
  }
  return <Card className="p-4 space-y-4">
    <div>
      <h3 className="text-xl font-semibold">Horario semanal por profesor</h3>
      <p className="text-sm text-muted-foreground">Selecciona un profesor y periodo. Marca una o varias casillas consecutivas; después elige grupo y materia. El aula se obtiene del grupo para ese semestre.</p>
    </div>
    <div className="grid gap-3 sm:grid-cols-2">
      <Choice label="Profesor" value={teacher} onChange={v => { setTeacher(v); setSelected([]); }} options={teacherOptions}/>
      <Choice label="Periodo académico" value={period} onChange={v => { setPeriod(v); setSelected([]); }} options={periodOptions}/>
    </div>
    {(!data.periods.length || !data.classrooms.length) && <p className="text-sm text-amber-600">Antes de publicar, Secretaría debe registrar el periodo y las aulas reales.</p>}
    {teacher && period && <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] border-separate border-spacing-1 text-center text-sm">
        <thead><tr><th className="w-20 p-2">Horas</th>{weekdays.map(day=><th key={day} className="p-2">{DAYS[day]}</th>)}</tr></thead>
        <tbody>{hours.map(hour=><tr key={hour}>
          <th className="whitespace-nowrap p-2 text-left">{String(hour).padStart(2,"0")}:00–{String(hour+1).padStart(2,"0")}:00</th>
          {weekdays.map(day=>{
            const key=keyOf(day,hour), item=occupied.get(key), isSelected=selected.includes(key);
            return <td key={key}>
              <button type="button" disabled={!!item} onClick={()=>toggle(day,hour)}
                aria-pressed={isSelected}
                className={`min-h-16 w-full rounded-xl border p-2 text-xs transition ${item ? "cursor-not-allowed border-slate-500 bg-slate-200 text-slate-900" : isSelected ? "border-cyan-300 bg-cyan-500/25 ring-2 ring-cyan-400" : "border-border bg-muted/40 hover:bg-accent"}`}>
                {item ? <><strong>{item.title}</strong><span className="block">Grupo {item.group}</span><span className="block">{item.room}</span></> : isSelected ? "Seleccionado" : "＋"}
              </button>
            </td>;
          })}
        </tr>)}</tbody>
      </table>
    </div>}
    {teacher && period && <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-muted-foreground">{selected.length} bloques seleccionados</span>
      <Button disabled={!selected.length} onClick={startDraft}>Asignar materia y grupo</Button>
      <Button variant="outline" disabled={!selected.length} onClick={()=>setSelected([])}>Limpiar selección</Button>
    </div>}
    {draft && <AssignmentEditor initial={draft} onClose={()=>{setDraft(null);setSelected([]);}} />}
  </Card>;
}
