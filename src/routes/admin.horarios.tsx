import { useEffect, useMemo, useState } from "react";
import { db, useDbVersion } from "@/lib/dataStore";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { AssignmentEditor } from "@/components/scheduling/AssignmentEditor";
import { useScheduleSync } from "@/hooks/useScheduleSync";
import { ensureCalendar, refreshAssignments, transitionAssignment } from "@/services/assignmentService";
import { idMaps } from "@/services/bootstrap";
import { downloadPdf } from "@/services/schedulePdfService";
import { buildHorarioPdf } from "@/services/hojaMembretadaPdf";
import type { TimetableDocument } from "@/services/schedulePdfService";
import type { AssignmentContext, AssignmentDraft, AssignmentEditorState, ScheduleShift } from "@/types/scheduling";
import { DAYS } from "@/types/scheduling";
import { calendarCodeForStart, nextCalendarCode, SHIFT_PERIODS, validateCalendarDates, WEEKDAYS } from "@/utils/scheduleRules";

const keyOf = (day: string, start: string) => day + "|" + start;
const formatDateMx = (value?: string | null) => {
  if (!value) return "—";
  const match = /^(\\d{4})-(\\d{2})-(\\d{2})/.exec(value);
  if (!match) return value;
  return `${match[3]}/${match[2]}/${match[1]}`;
};

export default function AssignmentsPage() {
  useDbVersion();
  useScheduleSync();
  const { user, bootstrapping } = useAuth();
  const data = db();
  const [query, setQuery] = useState("");
  const [shift, setShift] = useState<ScheduleShift>("morning");
  const [teacherId, setTeacherId] = useState("");
  const [periodId, setPeriodId] = useState("");
  const [editor, setEditor] = useState<AssignmentEditorState | null>(null);
  const [selectedCells, setSelectedCells] = useState<AssignmentDraft['block'][]>([]);
  const [workspaceReady, setWorkspaceReady] = useState(false);

  // Restore the timetable workspace after a reload, scoped to the signed-in user.
  useEffect(() => {
    if (!user) return;
    const key = "sia:horarios:workspace:v2:" + user.code;
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const saved = JSON.parse(raw) as { teacherId?: string; periodId?: string; shift?: ScheduleShift; editor?: AssignmentEditorState | null; selectedCells?: AssignmentDraft['block'][] };
        if (saved.teacherId) setTeacherId(saved.teacherId);
        if (saved.periodId) setPeriodId(saved.periodId);
        if (saved.shift === "morning" || saved.shift === "evening") setShift(saved.shift);
        if (saved.editor?.context && saved.editor?.draft) setEditor(saved.editor);
        if (Array.isArray(saved.selectedCells)) setSelectedCells(saved.selectedCells);
      }
    } catch { /* Ignore damaged workspace cache and start clean. */ }
    setWorkspaceReady(true);
  }, [user?.code]);

  useEffect(() => {
    if (!user || !workspaceReady) return;
    const key = "sia:horarios:workspace:v2:" + user.code;
    localStorage.setItem(key, JSON.stringify({ teacherId, periodId, shift, editor, selectedCells }));
  }, [user?.code, workspaceReady, teacherId, periodId, shift, editor, selectedCells]);
  const [pendingRevisions, setPendingRevisions] = useState<Array<{ revisionId: string; version: number; draft: AssignmentDraft; context: AssignmentContext }>>([]);
  const [confirmingSchedule, setConfirmingSchedule] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [creatingCalendar, setCreatingCalendar] = useState(false);
  const [calendarStart, setCalendarStart] = useState("");
  const [calendarEnd, setCalendarEnd] = useState("");
  const [savingCalendar, setSavingCalendar] = useState(false);

  const teachers = useMemo(() => data.teachers.map(t => ({
    id: idMaps.teacherIdByCode.get(t.codigo.toUpperCase()) || "",
    code: t.codigo,
    name: [t.nombre, t.apellido_paterno, t.apellido_materno].filter(Boolean).join(" "),
  })).filter(t => t.id).sort((a,b) => a.name.localeCompare(b.name, "es")), [data]);
  const filtered = teachers.filter(t => (t.code + " " + t.name).toLocaleLowerCase("es").includes(query.toLocaleLowerCase("es")));
  const teacher = teachers.find(t => t.id === teacherId);
  const orderedPeriods = [...data.periods].sort((a,b) => b.code.localeCompare(a.code, "es"));
  const selectedPeriod = data.periods.find(p => p.id === periodId) || orderedPeriods[0];
  const nextCode = orderedPeriods[0] ? nextCalendarCode(orderedPeriods[0].code) : "";

  const assignments = data.assignments.filter(a =>
    a.teacher_id === teacherId && a.active && selectedPeriod && a.academic_period_id === selectedPeriod.id
  );
  const rows = assignments.flatMap(a => {
    const revision = data.revisions.find(r => r.id === a.current_revision_id && r.status === "confirmed");
    if (!revision) return [];
    const group = data.rawGroups.find(g => g.id === a.group_id);
    if (!group || group.shift !== shift) return [];
    return data.assignmentBlocks.filter(b => b.revision_id === revision.id).map(b => ({
      assignment: a, revision, subject: data.catalog.find(s => s.id === b.subject_id) || data.catalog.find(s => s.id === a.subject_id), group, block: b,
    }));
  });
  const persistedDraftRows = data.assignments
    .filter(a => a.teacher_id === teacherId && a.active && selectedPeriod && a.academic_period_id === selectedPeriod.id)
    .flatMap(a => {
      const revision = data.revisions.find(r => r.assignment_id === a.id && (r.status === "draft" || r.status === "changes_requested"));
      const group = data.rawGroups.find(g => g.id === a.group_id);
      if (!revision || !group || group.shift !== shift) return [];
      const subject = data.catalog.find(s => s.id === a.subject_id);
      if (!subject) return [];
      return data.assignmentBlocks.filter(block => block.revision_id === revision.id).map(block => ({
        assignment: a, revision, subject, group, block, pending: true as const,
      }));
    });
  const pendingRows = [
    ...persistedDraftRows,
    ...pendingRevisions
    .filter(item => item.context.teacherId === teacherId && item.context.periodId === selectedPeriod?.id && item.context.shift === shift)
    .flatMap(item => {
      const revision = data.revisions.find(r => r.id === item.revisionId);
      const assignment = data.assignments.find(a => a.id === revision?.assignment_id);
      const subject = data.catalog.find(s => s.id === (assignment?.subject_id || item.draft.subjectId));
      const group = data.rawGroups.find(g => g.id === (assignment?.group_id || item.draft.groupId));
      if (!subject || !group) return [];
      const savedBlocks = data.assignmentBlocks
        .filter(block => block.revision_id === item.revisionId)
        .map(block => ({ day_of_week: block.day_of_week, start_time: block.start_time.slice(0,5), end_time: block.end_time.slice(0,5), classroom_id: block.classroom_id || "", classroom: block.classroom }));
      const blocks = savedBlocks.length ? savedBlocks : (item.draft.blocks?.length ? item.draft.blocks : [item.draft.block]);
      return blocks.map(block => ({
        assignment: { id: assignment?.id || "pending:" + item.revisionId },
        revision: { id: item.revisionId },
        subject, group, block,
        pending: true as const,
      }));
    }),
  ];
  const dedupedPendingRows = [...new Map(pendingRows.map(item => [item.revision.id + "|" + item.block.day_of_week + "|" + item.block.start_time, item])).values()];
  const gridRows = [
    ...rows.map(item => ({ ...item, pending: false as const })),
    ...dedupedPendingRows,
  ];
  // Only validate conflicts introduced by pending proposals. Confirmed timetable
  // rows are context, not new changes, and must not generate unrelated warnings.
  const editorBlocks = editor?.draft.blocks?.length ? editor.draft.blocks : editor ? [editor.draft.block] : [];
  const conflictCandidates = editor ? editorBlocks.map(block => ({
    block,
    assignmentId: editor.draft.assignmentId || "",
    groupId: editor.draft.groupId,
  })).filter(item => !!item.groupId) : [];
  const scheduleConflicts = conflictCandidates.flatMap(item => {
    const candidate = item.block;
    return data.assignments.filter(other => other.active && other.id !== item.assignmentId).flatMap(other => {
      const revision = data.revisions.find(r => r.id === other.current_revision_id && r.status === "confirmed");
      if (!revision) return [];
      const sameGroup = other.group_id === item.groupId;
      const otherTeacher = other.teacher_id === editor?.context.teacherId;
      const conflict = data.assignmentBlocks.find(block =>
        block.revision_id === revision.id &&
        block.day_of_week === candidate.day_of_week &&
        block.start_time.slice(0, 5) < candidate.end_time.slice(0, 5) &&
        candidate.start_time.slice(0, 5) < block.end_time.slice(0, 5) &&
        (otherTeacher || sameGroup || (block.classroom_id && block.classroom_id === candidate.classroom_id))
      );
      if (!conflict) return [];
      const subject = data.catalog.find(s => s.id === other.subject_id)?.name || "Otra materia";
      const group = data.rawGroups.find(g => g.id === other.group_id)?.name || "Grupo";
      const teacherRecord = data.teachers.find(t => idMaps.teacherIdByCode.get(t.codigo.toUpperCase()) === other.teacher_id);
      const teacherName = teacherRecord ? [teacherRecord.nombre, teacherRecord.apellido_paterno, teacherRecord.apellido_materno].filter(Boolean).join(" ") : "Profesor sin identificar";
      return [{ subject, group, teacher: teacherName, day: DAYS[conflict.day_of_week], start: conflict.start_time.slice(0,5), end: conflict.end_time.slice(0,5) }];
    });
  });
  const uniqueConflicts = [...new Map(scheduleConflicts.map(x => [x.subject+"|"+x.group+"|"+x.teacher+"|"+x.day+"|"+x.start, x])).values()];
  const hasSchedule = gridRows.length > 0;
  const doc: TimetableDocument = {
    teacher: teacher?.name || "", teacherCode: teacher?.code || "",
    rows: gridRows.map(x => ({
      subject: x.subject?.name || "Materia por verificar", code: x.subject?.code || "Sin CRN",
      group: x.group?.name || "Grupo por verificar", semester: x.subject?.semester || x.group?.semester || 0,
      day: DAYS[x.block.day_of_week], start: x.block.start_time.slice(0,5), end: x.block.end_time.slice(0,5),
      room: x.block.classroom || "Por verificar", period: selectedPeriod?.name || "Calendario por verificar",
    })),
  };
  const cells = new Map<string, (typeof gridRows)[number]>();
  for (const item of gridRows) cells.set(keyOf(item.block.day_of_week, item.block.start_time.slice(0,5)), item);
  const mergedSpans = new Map<string, number>();
  const mergedCovered = new Set<string>();
  for (const day of WEEKDAYS) {
    const periods = SHIFT_PERIODS[shift];
    for (let i = 0; i < periods.length; i++) {
      const current = cells.get(keyOf(day, periods[i][0]));
      const cellKey = keyOf(day, periods[i][0]);
      if (!current || mergedCovered.has(cellKey)) continue;
      let span = 1;
      for (let j = i + 1; j < periods.length; j++) {
        const next = cells.get(keyOf(day, periods[j][0]));
        if (periods[j - 1][1] !== periods[j][0] || !next || next.assignment.id !== current.assignment.id) break;
        mergedCovered.add(keyOf(day, periods[j][0]));
        span++;
      }
      mergedSpans.set(cellKey, span);
    }
  }

  async function refresh() {
    if (!user || refreshing) return;
    setRefreshing(true); setError("");
    try { await refreshAssignments(user.role, user.code); }
    catch (e) { setError(e instanceof Error ? e.message : "No se pudo actualizar la información."); }
    finally { setRefreshing(false); }
  }
  function contextFor(periodIdValue: string): AssignmentContext {
    const period = data.periods.find(p => p.id === periodIdValue);
    return {
      teacherId, periodId: periodIdValue, shift,
      effectiveFrom: period?.starts_on || "", effectiveTo: period?.ends_on || "",
    };
  }
  function newDraft(day: typeof WEEKDAYS[number], period: readonly [string,string]): AssignmentEditorState {
    return {
      context: contextFor(selectedPeriod?.id || ""),
      draft: {
        expectedVersion: 0, subjectId: "", groupId: "", note: "",
        block: { day_of_week: day, start_time: period[0], end_time: period[1], classroom_id: "" },
      },
    };
  }
  function editDraft(item: typeof gridRows[number]): AssignmentEditorState {
    const period = data.periods.find(p => p.id === item.assignment.academic_period_id);
    return {
      context: {
        teacherId: item.assignment.teacher_id || teacherId,
        periodId: item.assignment.academic_period_id || "",
        shift: item.group.shift,
        effectiveFrom: period?.starts_on || item.revision.effective_from || "",
        effectiveTo: period?.ends_on || item.revision.effective_to || "",
      },
      draft: {
        assignmentId: item.assignment.id,
        revisionId: item.pending ? item.revision.id : undefined,
        cancelRevisionId: item.revision.id,
        cancelRevisionVersion: item.revision.version,
        expectedVersion: item.pending ? item.revision.version : Math.max(...data.revisions.filter(x => x.assignment_id === item.assignment.id).map(x => x.version)),
        subjectId: item.assignment.subject_id,
        groupId: item.assignment.group_id || "",
        note: item.revision.note || "",
        block: {
          day_of_week: item.block.day_of_week,
          start_time: item.block.start_time.slice(0,5),
          end_time: item.block.end_time.slice(0,5),
          classroom_id: item.block.classroom_id || "",
        },
        blocks: data.assignmentBlocks.filter(b => b.revision_id === item.revision.id).map(b => ({ day_of_week: b.day_of_week, start_time: b.start_time.slice(0,5), end_time: b.end_time.slice(0,5), classroom_id: b.classroom_id || "" })),
      },
    };
  }
  useEffect(() => {
    const handleShiftRelease = (event: KeyboardEvent) => {
      if (event.key !== "Shift" || selectedCells.length === 0 || !teacherId || !selectedPeriod) return;
      const ordered = [...selectedCells].sort((a,b) => a.day_of_week.localeCompare(b.day_of_week) || a.start_time.localeCompare(b.start_time));
      const selectedItems = ordered.map(block => cells.get(keyOf(block.day_of_week, block.start_time.slice(0,5)))).filter(Boolean);
      const occupied = selectedItems.filter(item => item && item.assignment.id);
      if (occupied.length) {
        const assignmentId = occupied[0]!.assignment.id;
        if (occupied.some(item => item!.assignment.id !== assignmentId)) {
          setError("Selecciona bloques de una sola materia para editarlos o eliminarlos.");
          return;
        }
        setEditor(editDraft(occupied[0]!));
        return;
      }
      const first = ordered[0];
      const base = newDraft(first.day_of_week, [first.start_time, first.end_time]);
      setEditor({ ...base, draft: { ...base.draft, blocks: ordered } });
    };
    window.addEventListener("keyup", handleShiftRelease);
    return () => window.removeEventListener("keyup", handleShiftRelease);
  }, [selectedCells, teacherId, selectedPeriod?.id, shift, editor]);

  async function saveNewCalendar() {
    const invalid = validateCalendarDates(calendarStart, calendarEnd);
    if (invalid) { setError(invalid); return; }
    const code = calendarCodeForStart(calendarStart);
    if (nextCode && code !== nextCode) {
      setError(`El siguiente Calendario debe ser ${nextCode}; revisa la Fecha de inicio.`);
      return;
    }
    setSavingCalendar(true); setError("");
    try {
      const id = await ensureCalendar(calendarStart, calendarEnd);
      await refresh();
      setPeriodId(id);
      setCreatingCalendar(false);
      setCalendarStart("");
      setCalendarEnd("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo crear el Calendario.");
    } finally { setSavingCalendar(false); }
  }

  if (bootstrapping) return <p role="status">Cargando profesores…</p>;
  if (!data.schedulingReady) return <Card className="p-6 space-y-3"><h2 className="text-xl font-semibold">Horarios de profesores</h2><p>El módulo de horarios todavía no está disponible. No se modificaron los horarios existentes.</p><Button onClick={()=>void refresh()} disabled={refreshing}>Reintentar conexión</Button>{error && <p role="alert">{error}</p>}</Card>;

  if (teacher) return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><Button variant="ghost" onClick={()=>{setTeacherId("");setEditor(null);setCreatingCalendar(false);}}>← Profesores</Button><h2 className="mt-2 text-2xl font-bold">{teacher.code} — {teacher.name}</h2><p className="text-sm text-muted-foreground">Horario académico del profesor</p></div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={async()=>{try{downloadPdf(await buildHorarioPdf(doc), "horario-"+teacher.code+".pdf");}catch(e){setError(e instanceof Error?e.message:"No se pudo generar el horario.");}}} disabled={!hasSchedule || uniqueConflicts.length > 0}>Descargar horario</Button>
      </div>
    </div>
    <div className="flex flex-wrap gap-2">
      <Button variant={shift === "morning" ? "default" : "outline"} onClick={()=>{setShift("morning");setEditor(null);}}>Turno Matutino</Button>
      <Button variant={shift === "evening" ? "default" : "outline"} onClick={()=>{setShift("evening");setEditor(null);}}>Turno Vespertino</Button>
    </div>
    <div className="flex flex-wrap items-end gap-3">
      <label className="grid gap-1 text-sm"><span>Calendario</span><select className="h-10 rounded-md border border-input bg-background px-3" value={selectedPeriod?.id || ""} onChange={e=>{setPeriodId(e.target.value);setEditor(null);}}><option value="" disabled>Selecciona un calendario</option>{orderedPeriods.map(p=><option key={p.id} value={p.id}>{p.code}</option>)}</select></label>
      {selectedPeriod && <div className="text-xs text-muted-foreground">Vigencia: {formatDateMx(selectedPeriod.starts_on)} — {formatDateMx(selectedPeriod.ends_on)}</div>}
      <span className="text-sm text-muted-foreground">{gridRows.length} bloques de clase</span>
    </div>
    {selectedPeriod ? <Card className="overflow-x-auto p-4">
      <h3 className="mb-1 text-lg font-semibold">Horario semanal · {shift === "morning" ? "Matutino" : "Vespertino"}</h3>
      <p className="mb-3 text-xs text-muted-foreground">{shift === "morning" ? "Receso 09:15–10:15 · Entrada 07:00" : "Receso 16:00–17:00 · Entrada 14:00"}</p>
      <table className="w-full min-w-[720px] border-separate border-spacing-1 text-center text-sm">
        <thead><tr><th className="w-24 p-2 text-left">Horas</th>{WEEKDAYS.map(day=><th key={day} className="p-2 capitalize">{DAYS[day]}</th>)}</tr></thead>
        <tbody>{SHIFT_PERIODS[shift].map(period=><tr key={period[0]} className="h-20">
          <th className="h-20 whitespace-nowrap p-2 text-left">{period[0]}–{period[1]}</th>
          {WEEKDAYS.map(day=>{const cellKey=keyOf(day,period[0]);const item=cells.get(cellKey);if(mergedCovered.has(cellKey))return null;const span=mergedSpans.get(cellKey)||1;return <td key={day} rowSpan={span} style={{ height: `calc(${span} * 5rem + ${(span - 1) * 0.25}rem)` }} className="min-w-28 align-middle">
            <button type="button" onClick={(event)=>{if(event.shiftKey){setSelectedCells(current=>current.some(x=>x.day_of_week===day && x.start_time===period[0])?current.filter(x=>!(x.day_of_week===day && x.start_time===period[0])):[...current,{day_of_week:day,start_time:item?.block.start_time.slice(0,5)||period[0],end_time:item?.block.end_time.slice(0,5)||period[1],classroom_id:item?.block.classroom_id||""}]);return;}setSelectedCells([]);setEditor(item ? editDraft(item) : newDraft(day,period));}}
              className={"block h-full min-h-16 w-full rounded-xl border p-2 text-left text-xs transition-colors focus:outline-none focus-visible:outline-none focus:ring-0 focus-visible:ring-0 focus-visible:ring-offset-0 "+(selectedCells.some(x=>x.day_of_week===day && x.start_time===period[0])?"border-amber-400 bg-amber-400/15":item?.pending?"border-amber-400/70 bg-amber-400/10":item?"border-cyan-400/30 bg-cyan-500/10 hover:bg-cyan-500/20":"border-border bg-muted/30 hover:bg-muted/50 active:bg-muted/50")}>
              <strong className="block text-xs">{item?.subject?.name || (item ? "Materia" : "+ Asignar materia")}</strong>
              {item && <><span className="block text-[11px]">Grupo {item.group?.name || "Por verificar"}</span><span className="block text-[11px] text-muted-foreground">{item.block.classroom || data.classrooms.find(room => room.id === item.block.classroom_id)?.code || "Aula por verificar"}</span>{item.pending && <span className="mt-1 inline-block rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">Pendiente</span>}</>}
            </button>
          </td>;})}
        </tr>)}</tbody>
      </table>
      {selectedCells.length > 0 && <div className="mt-3 rounded-lg border border-amber-400/40 bg-amber-400/5 p-3"><p className="text-sm text-muted-foreground">{selectedCells.length} bloques seleccionados. Selecciona una materia y un grupo en el formulario inferior.</p><div className="mt-2"><Button variant="outline" size="sm" onClick={()=>{setSelectedCells([]);setEditor(null);}}>Limpiar selección</Button></div></div>}
    </Card> : <Card className="p-6 text-sm text-muted-foreground">Crea o selecciona un Calendario para configurar las materias y los bloques.</Card>}
    {uniqueConflicts.length > 0 && <Card role="alert" className="border-rose-500/70 bg-rose-500/10 p-4"><p className="text-lg font-bold text-rose-200">No se puede descargar este horario: hay cruces de horario</p><div className="mt-2 space-y-2">{uniqueConflicts.map((conflict,index)=><div key={index} className="rounded-lg border border-rose-400/30 bg-black/10 p-3 text-sm"><p className="font-semibold text-rose-100">Materia en conflicto: {conflict.subject}</p><p>Grupo: {conflict.group} · Profesor: {conflict.teacher}</p><p>{conflict.day} · {conflict.start}–{conflict.end}</p></div>)}</div></Card>}
    {(() => {
      const allPendingForTeacher = data.assignments
        .filter(a => a.active && a.teacher_id === teacherId && a.academic_period_id === selectedPeriod?.id)
        .flatMap(a => data.revisions
          .filter(r => r.assignment_id === a.id && (r.status === "draft" || r.status === "changes_requested"))
          .map(r => ({ revisionId: r.id, version: r.version })));
      const uniquePending = [...new Map(allPendingForTeacher.map(item => [item.revisionId, item])).values()];
      return uniquePending.length > 0 && <Card className="flex flex-wrap items-center justify-between gap-3 border-amber-400/70 bg-amber-400/10 p-3"><div><p className="font-semibold text-amber-200">Horario pendiente de confirmación</p><p className="text-xs text-muted-foreground">{uniquePending.length} propuestas pendientes, incluyendo otros bloques del profesor. Aún no son oficiales.</p></div><Button disabled={confirmingSchedule} onClick={async()=>{setConfirmingSchedule(true);setError("");try{for(const item of uniquePending){await transitionAssignment(item.revisionId,item.version,"confirm");}await refresh();setPendingRevisions([]);}catch(e){setError(typeof e==="object" && e && "message" in e ? String((e as {message:unknown}).message) : "No se pudo confirmar el horario.");}finally{setConfirmingSchedule(false);}}}>{confirmingSchedule ? "Confirmando…" : "Confirmar horario"}</Button></Card>;
    })()}
    {editor && <AssignmentEditor key={editor.context.teacherId+":"+editor.context.periodId+":"+editor.context.shift+":"+editor.draft.block.day_of_week+":"+editor.draft.block.start_time+":"+(editor.draft.assignmentId||"new")} initial={editor.draft} context={editor.context} onClose={()=>{setEditor(null);setSelectedCells([]);}} onDeleted={async(revisionId)=>{setPendingRevisions(current=>current.filter(item=>item.revisionId!==revisionId));setEditor(null);setSelectedCells([]);await refresh();}} onDraftChange={(draft)=>setEditor(current=>current?{...current,draft}:current)} onSaved={(revisionId,version,draft,ctx)=>{setPendingRevisions(current=>[...current.filter(item=>item.revisionId!==revisionId),{revisionId,version,draft,context:ctx}]);setEditor(null);setSelectedCells([]);}} />}
    {error && <Card role="alert" className="border-rose-500/70 bg-rose-500/10 p-4"><p className="font-semibold text-rose-300">No se pudo completar la operación</p><p className="mt-1 text-sm text-rose-100">{error}</p></Card>}
  </div>;

  return <div className="space-y-4">
    <div><h2 className="text-2xl font-bold">Horarios de profesores</h2><p className="text-sm text-muted-foreground">Selecciona el Calendario y después consulta o configura el horario de cualquier profesor.</p></div>
    <Card className="flex flex-wrap items-end gap-3 p-4">
      <label className="grid min-w-56 flex-1 gap-1 text-sm"><span>Calendario académico</span><select className="h-10 rounded-md border border-input bg-background px-3" value={periodId || selectedPeriod?.id || ""} onChange={e=>setPeriodId(e.target.value)}><option value="" disabled>Selecciona un calendario</option>{orderedPeriods.map(p=><option key={p.id} value={p.id}>{p.code} · {formatDateMx(p.starts_on)} — {formatDateMx(p.ends_on)}</option>)}</select></label>
      <Button variant="outline" onClick={()=>{setCreatingCalendar(v=>!v);setError("");setCalendarStart("");setCalendarEnd("");}}>{creatingCalendar ? "Cerrar creación" : "＋ Crear Calendario"}</Button>
    </Card>
    {creatingCalendar && <Card className="space-y-3 p-4">
      <h3 className="font-semibold">Nuevo Calendario {nextCode ? "· Siguiente sugerido: " + nextCode : ""}</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">Fecha de inicio<Input type="date" value={calendarStart} onChange={e=>setCalendarStart(e.target.value)} /></label>
        <label className="grid gap-1 text-sm">Fecha de fin<Input type="date" min={calendarStart || undefined} value={calendarEnd} onChange={e=>setCalendarEnd(e.target.value)} /></label>
      </div>
      <div className="flex gap-2"><Button disabled={savingCalendar || !calendarStart || !calendarEnd} onClick={()=>void saveNewCalendar()}>{savingCalendar ? "Guardando…" : "Crear Calendario"}</Button><Button variant="outline" disabled={savingCalendar} onClick={()=>setCreatingCalendar(false)}>Cancelar</Button></div>
    </Card>}
    <Input aria-label="Buscar profesor" placeholder="Buscar por código o nombre del profesor…" value={query} onChange={e=>setQuery(e.target.value)} />
    <div className="space-y-2">{filtered.map(t=>{const count=data.assignments.filter(a=>a.teacher_id===t.id && a.active && data.revisions.some(r=>r.id===a.current_revision_id && r.status==="confirmed")).length;return <Card key={t.id} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="font-semibold">{t.code} — {t.name}</p><p className="text-xs text-muted-foreground">{count ? "Horario registrado" : "Sin horario registrado"}</p></div><div className="flex shrink-0 gap-2"><Button onClick={()=>{setTeacherId(t.id);setPeriodId(orderedPeriods[0]?.id || "");}}>Ver horario</Button><Button variant="secondary" disabled={!count} onClick={async()=>{const a=data.assignments.filter(x=>x.teacher_id===t.id&&x.active);const rs=a.flatMap(x=>{const r=data.revisions.find(y=>y.id===x.current_revision_id&&y.status==="confirmed");return r?data.assignmentBlocks.filter(b=>b.revision_id===r.id).map(b=>({a:x,r,b})):[];});const d:TimetableDocument={teacher:t.name,teacherCode:t.code,rows:rs.map(x=>({subject:data.catalog.find(s=>s.id===(x.b.subject_id||x.a.subject_id))?.name||"Materia",code:data.catalog.find(s=>s.id===(x.b.subject_id||x.a.subject_id))?.code||"Sin CRN",group:data.rawGroups.find(g=>g.id===x.a.group_id)?.name||"Por verificar",semester:data.catalog.find(s=>s.id===(x.b.subject_id||x.a.subject_id))?.semester||data.rawGroups.find(g=>g.id===x.a.group_id)?.semester||0,day:DAYS[x.b.day_of_week],start:x.b.start_time.slice(0,5),end:x.b.end_time.slice(0,5),room:x.b.classroom||"Por verificar",period:data.periods.find(p=>p.id===x.a.academic_period_id)?.name||"Calendario"}))};try{downloadPdf(await buildHorarioPdf(d),"horario-"+t.code+".pdf");}catch(e){setError(e instanceof Error?e.message:"No se pudo generar el horario.");}}}>Descargar</Button></div></Card>;})}</div>
    {!filtered.length && <Card className="p-6 text-sm text-muted-foreground">No se encontraron profesores con ese código o nombre.</Card>}
    {error && <p role="alert" className="text-destructive">{error}</p>}
  </div>;
}
