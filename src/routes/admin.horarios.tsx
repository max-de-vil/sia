import { useMemo, useState } from "react";
import { db, useDbVersion } from "@/lib/dataStore";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { AssignmentEditor } from "@/components/scheduling/AssignmentEditor";
import { useScheduleSync } from "@/hooks/useScheduleSync";
import { refreshAssignments } from "@/services/assignmentService";
import { idMaps } from "@/services/bootstrap";
import { buildTimetablePdf, downloadPdf } from "@/services/schedulePdfService";
import type { TimetableDocument } from "@/services/schedulePdfService";
import type { AssignmentDraft, ScheduleBlock } from "@/types/scheduling";
import { DAYS } from "@/types/scheduling";

const weekdays = ["monday", "tuesday", "wednesday", "thursday", "friday"] as const;
const SHIFT_PERIODS = {
  morning: [["07:00","07:45"],["07:45","08:30"],["08:30","09:15"],["10:15","11:00"],["11:00","11:45"],["11:45","12:30"]],
  afternoon: [["14:00","14:40"],["14:40","15:20"],["15:20","16:00"],["17:00","17:40"],["17:40","18:20"],["18:20","19:00"]],
} as const;
type Shift = keyof typeof SHIFT_PERIODS;
const keyOf = (day: string, start: string) => day + "|" + start;
export default function AssignmentsPage() {
  useDbVersion();
  useScheduleSync();
  const { user, bootstrapping } = useAuth();
  const data = db();
  const [query, setQuery] = useState("");
  const [shift, setShift] = useState<Shift>("morning");
  const [teacherId, setTeacherId] = useState("");
  const [periodId, setPeriodId] = useState("");
  const [editor, setEditor] = useState<AssignmentDraft | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const teachers = useMemo(() => data.teachers.map(t => ({
    id: idMaps.teacherIdByCode.get(t.codigo.toUpperCase()) || "",
    code: t.codigo,
    name: [t.nombre, t.apellido_paterno, t.apellido_materno].filter(Boolean).join(" "),
  })).filter(t => t.id).sort((a,b) => a.name.localeCompare(b.name, "es")), [data]);
  const filtered = teachers.filter(t => (t.code + " " + t.name).toLocaleLowerCase("es").includes(query.toLocaleLowerCase("es")));
  const teacher = teachers.find(t => t.id === teacherId);
  const assignments = data.assignments.filter(a => a.teacher_id === teacherId && a.active &&
    (periodId === "all" || a.academic_period_id === periodId));
  const rows = assignments.flatMap(a => {
    const revision = data.revisions.find(r => r.id === a.current_revision_id && r.status === "confirmed");
    if (!revision) return [];
    const subject = data.catalog.find(s => s.id === a.subject_id);
    const group = data.rawGroups.find(g => g.id === a.group_id);
    return data.assignmentBlocks.filter(b => b.revision_id === revision.id).map(b => ({
      assignment: a, revision, subject, group, block: b,
    }));
  });
  const hasSchedule = rows.length > 0;
  const doc: TimetableDocument = {
    teacher: teacher?.name || "", teacherCode: teacher?.code || "",
    rows: rows.map(x => ({
      subject: x.subject?.name || "Materia por verificar", code: x.subject?.code || "Sin clave",
      group: x.group?.name || "Grupo por verificar", semester: x.subject?.semester || x.group?.semester || 0,
      day: DAYS[x.block.day_of_week], start: x.block.start_time.slice(0,5), end: x.block.end_time.slice(0,5),
      room: x.block.classroom || "Por verificar",
      period: data.periods.find(p => p.id === x.assignment.academic_period_id)?.name || "Periodo por verificar",
    })),
  };
  const cells = new Map();
  for (const item of rows) {
    const start = Number(item.block.start_time.slice(0, 2));
    const end = Number(item.block.end_time.slice(0, 2));
    for (let hour = start; hour < end; hour++) cells.set(keyOf(item.block.day_of_week, hour), item);
  }
  async function refresh() {
    if (!user || refreshing) return;
    setRefreshing(true); setError("");
    try { await refreshAssignments(user.role, user.code); }
    catch (e) { setError(e instanceof Error ? e.message : "No se pudo actualizar la información."); }
    finally { setRefreshing(false); }
  }
  function newDraft(day: typeof weekdays[number], period: readonly [string,string]): AssignmentDraft {
    const p = data.periods.find(x => x.id === periodId) || data.periods[0];
    const block: ScheduleBlock = { day_of_week: day, start_time: period[0], end_time: period[1], classroom_id: "" };
    const today = new Date().toISOString().slice(0,10);
    return { expectedVersion: 0, subjectId: "", groupId: "", teacherId, periodId: p?.id || "", effectiveFrom: p?.starts_on && p.starts_on > today ? p.starts_on : today, note: "", blocks: [block] };
  }
  function editDraft(item: typeof rows[number]): AssignmentDraft {
    const a=item.assignment, r=item.revision;
    return { assignmentId:a.id, expectedVersion:Math.max(...data.revisions.filter(x=>x.assignment_id===a.id).map(x=>x.version)), subjectId:a.subject_id, groupId:a.group_id || "", teacherId:a.teacher_id || "", periodId:a.academic_period_id || "", effectiveFrom:r.effective_from || "", note:r.note || "",
      blocks:data.assignmentBlocks.filter(b=>b.revision_id===r.id).map(b=>({day_of_week:b.day_of_week,start_time:b.start_time.slice(0,5),end_time:b.end_time.slice(0,5),classroom_id:b.classroom_id || ""})) };
  }
  if (bootstrapping) return <p role="status">Cargando profesores…</p>;
  if (!data.schedulingReady) return <Card className="p-6 space-y-3"><h2 className="text-xl font-semibold">Horarios de profesores</h2><p>El módulo de horarios todavía no está disponible. No se modificaron los horarios existentes.</p><Button onClick={()=>void refresh()} disabled={refreshing}>Reintentar conexión</Button>{error && <p role="alert">{error}</p>}</Card>;
  if (teacher) return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><Button variant="ghost" onClick={()=>{setTeacherId("");setEditor(null);}}>← Profesores</Button><h2 className="mt-2 text-2xl font-bold">{teacher.code} — {teacher.name}</h2><p className="text-sm text-muted-foreground">Horario académico del profesor</p></div>
      <div className="flex gap-2"><Button variant="secondary" onClick={async()=>{try{downloadPdf(await buildTimetablePdf(doc), "horario-"+teacher.code+".pdf");}catch(e){setError(e instanceof Error?e.message:"No se pudo generar el horario.");}}} disabled={!hasSchedule}>Descargar horario</Button><Button onClick={()=>setEditor(newDraft("monday",SHIFT_PERIODS[shift][0]))}>{hasSchedule ? "Editar horario" : "Crear horario"}</Button></div>
    </div>
    <div className="flex flex-wrap gap-2">
      <Button variant={shift === "morning" ? "default" : "outline"} onClick={()=>setShift("morning")}>Turno Matutino</Button>
      <Button variant={shift === "afternoon" ? "default" : "outline"} onClick={()=>setShift("afternoon")}>Turno Vespertino</Button>
    </div>
    <div className="flex flex-wrap items-center gap-3"><label className="grid gap-1 text-sm">Periodo<select className="h-10 rounded-md border border-input bg-background px-3" value={periodId} onChange={e=>setPeriodId(e.target.value)}><option value="all">Todos los periodos</option>{data.periods.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><span className="text-sm text-muted-foreground">{rows.length} bloques de clase</span></div>
    <Card className="overflow-x-auto p-4"><h3 className="mb-1 text-lg font-semibold">Horario semanal · {shift === "morning" ? "Matutino" : "Vespertino"}</h3><p className="mb-3 text-xs text-muted-foreground">{shift === "morning" ? "Receso 09:15–10:15 · Entrada 07:00" : "Receso 16:00–17:00 · Entrada 14:00"}</p><table className="w-full min-w-[720px] border-separate border-spacing-1 text-center text-sm"><thead><tr><th className="w-24 p-2 text-left">Horas</th>{weekdays.map(day=><th key={day} className="p-2 capitalize">{DAYS[day]}</th>)}</tr></thead><tbody>{SHIFT_PERIODS[shift].map((period,index)=><tr key={period[0]}><th className="whitespace-nowrap p-2 text-left">{period[0]}–{period[1]}</th>{weekdays.map(day=>{const item=cells.get(keyOf(day,period[0]));return <td key={day} className="min-w-28"><button type="button" onClick={()=>item ? setEditor(editDraft(item)) : setEditor(newDraft(day,period))} className={"block min-h-16 w-full rounded-xl border p-2 text-left "+(item?"border-cyan-400/30 bg-cyan-500/10 hover:bg-cyan-500/20":"border-transparent bg-muted/30 hover:bg-muted/50")}><strong className="block text-xs">{item?.subject?.name || (item ? "Materia" : "+ Agregar clase")}</strong>{item && <><span className="block text-[11px]">Grupo {item.group?.name || "Por verificar"}</span><span className="block text-[11px] text-muted-foreground">{item.block.classroom || "Aula por verificar"}</span></>}</button></td>;})}</tr>)}</tbody></table></Card>
    <p className="text-xs text-muted-foreground">Selecciona una celda para agregar una clase o editar la asignación que ya ocupa ese espacio. Los horarios oficiales se conservan mediante revisiones.</p>
    {editor && <AssignmentEditor initial={editor} onClose={()=>{setEditor(null);void refresh();}} />}
    {error && <p role="alert" className="text-destructive">{error}</p>}
  </div>;
  return <div className="space-y-4">
    <div><h2 className="text-2xl font-bold">Horarios de profesores</h2><p className="text-sm text-muted-foreground">Busca un profesor para consultar, crear, editar o descargar su horario.</p></div>
    <Input aria-label="Buscar profesor" placeholder="Buscar por código o nombre del profesor…" value={query} onChange={e=>setQuery(e.target.value)} />
    <div className="space-y-2">{filtered.map(t=>{const count=data.assignments.filter(a=>a.teacher_id===t.id && a.active && data.revisions.some(r=>r.id===a.current_revision_id && r.status==="confirmed")).length;return <Card key={t.id} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="font-semibold">{t.code} — {t.name}</p><p className="text-xs text-muted-foreground">{count ? "Horario registrado" : "Sin horario registrado"}</p></div><div className="flex shrink-0 gap-2"><Button onClick={()=>{setTeacherId(t.id);setPeriodId("all");}}>Ver horario</Button><Button variant="secondary" disabled={!count} onClick={async()=>{const savedTeacher=teacherId;setTeacherId(t.id);const a=data.assignments.filter(x=>x.teacher_id===t.id&&x.active);const rs=a.flatMap(x=>{const r=data.revisions.find(y=>y.id===x.current_revision_id&&y.status==="confirmed");return r?data.assignmentBlocks.filter(b=>b.revision_id===r.id).map(b=>({a,r,b})):[];});const d:TimetableDocument={teacher:t.name,teacherCode:t.code,rows:rs.map(x=>({subject:data.catalog.find(s=>s.id===x.a.subject_id)?.name||"Materia",code:data.catalog.find(s=>s.id===x.a.subject_id)?.code||"Sin clave",group:data.rawGroups.find(g=>g.id===x.a.group_id)?.name||"Por verificar",semester:data.catalog.find(s=>s.id===x.a.subject_id)?.semester||0,day:DAYS[x.b.day_of_week],start:x.b.start_time.slice(0,5),end:x.b.end_time.slice(0,5),room:x.b.classroom||"Por verificar",period:data.periods.find(p=>p.id===x.a.academic_period_id)?.name||"Periodo por verificar"}))};try{downloadPdf(await buildTimetablePdf(d),"horario-"+t.code+".pdf");}catch(e){setError(e instanceof Error?e.message:"No se pudo generar el horario.");}void savedTeacher;}}>Descargar</Button></div></Card>;})}</div>
    {!filtered.length && <Card className="p-6 text-sm text-muted-foreground">No se encontraron profesores con ese código o nombre.</Card>}
    {error && <p role="alert" className="text-destructive">{error}</p>}
  </div>;
}
