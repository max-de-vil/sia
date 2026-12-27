import { useState } from "react";
import { db } from "@/lib/dataStore";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Choice } from "./Choice";
import { saveAssignment, refreshAssignments } from "@/services/assignmentService";
import { DAYS } from "@/types/scheduling";
import type { AssignmentDraft, ScheduleBlock } from "@/types/scheduling";
const emptyBlock = (): ScheduleBlock => ({
  day_of_week: "monday",
  start_time: "",
  end_time: "",
  classroom_id: "",
});
export function AssignmentEditor({
  initial,
  onClose,
}: {
  initial?: AssignmentDraft;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const data = db();
  const [draft, setDraft] = useState<AssignmentDraft>(
    initial || {
      expectedVersion: 0,
      subjectId: "",
      groupId: "",
      teacherId: "",
      periodId: "",
      effectiveFrom: "",
      note: "",
      blocks: [emptyBlock()],
    },
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const change = (key: keyof AssignmentDraft, value: string) =>
    setDraft((d) => ({ ...d, [key]: value }));
  const selected = data.catalog.find((s) => s.id === draft.subjectId);
  const groups = data.rawGroups.filter(
    (g) => !selected || (g.career_id === selected.career_id && g.semester === selected.semester),
  );
  const groupRoom = data.groupClassrooms.find(x => x.group_id === draft.groupId && x.academic_period_id === draft.periodId);
  const groupRoomName = data.classrooms.find(x => x.id === groupRoom?.classroom_id);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!user || busy) return;
    setBusy(true);
    setError("");
    try {
      await saveAssignment(draft);
      await refreshAssignments(user.role, user.code);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String((e as { message?: string })?.message || e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card className="p-5">
      <form onSubmit={submit} className="space-y-4">
        <h3 className="text-lg font-semibold">
          {initial ? "Revisar asignación" : "Nueva asignación"}
        </h3>
        <p className="text-sm text-muted-foreground">
          Secretaría revisa los datos y confirma para publicar el horario oficial.
        </p>
        <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
          <Choice
            label="Materia y semestre"
            value={draft.subjectId}
            onChange={(v) => {
              change("subjectId", v);
              change("groupId", "");
            }}
            disabled={!!draft.assignmentId}
            options={data.catalog.map((s) => ({
              value: s.id,
              label: `${s.code || "Sin CRN"} · ${s.name} · ${s.semester}°`,
            }))}
          />
          <Choice
            label="Grupo"
            value={draft.groupId}
            onChange={(v) => { const room = data.groupClassrooms.find(x => x.group_id === v && x.academic_period_id === draft.periodId); setDraft(d => ({ ...d, groupId: v, blocks: d.blocks.map(b => ({ ...b, classroom_id: room?.classroom_id || "" })) })); }}
            disabled={!!draft.assignmentId}
            options={groups.map((g) => ({ value: g.id, label: `${g.name} · ${g.semester}°` }))}
          />
          {initial?.teacherId ? (
            <div className="rounded-md border border-border p-3 text-sm">
              <span className="text-muted-foreground">Profesor del horario</span>
              <p className="font-medium">{data.teachers.find(t => idMaps.teacherIdByCode.get(t.codigo.toUpperCase()) === draft.teacherId)?.nombre || "Profesor seleccionado"}</p>
            </div>
          ) : (
            <TeacherChoice value={draft.teacherId} disabled={!!draft.assignmentId} onChange={(v) => change("teacherId", v)} />
          )}
          <Choice
            label="Periodo académico"
            value={draft.periodId}
            onChange={(v) => { const room = data.groupClassrooms.find(x => x.group_id === draft.groupId && x.academic_period_id === v); setDraft(d => ({ ...d, periodId: v, blocks: d.blocks.map(b => ({ ...b, classroom_id: room?.classroom_id || "" })) })); }}
            disabled={
              !!draft.assignmentId &&
              !!data.assignments.find((a) => a.id === draft.assignmentId)?.academic_period_id
            }
            options={data.periods.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))}
          />
          <label className="grid gap-1 text-sm">
            Vigente desde
            <Input
              type="date"
              aria-label="Vigente desde"
              required
              min={data.periods.find((p) => p.id === draft.periodId)?.starts_on}
              max={data.periods.find((p) => p.id === draft.periodId)?.ends_on}
              value={draft.effectiveFrom}
              onChange={(e) => change("effectiveFrom", e.target.value)}
            />
          </label>
          <label className="grid gap-1 text-sm">
            Observaciones
            <Input
              aria-label="Observaciones"
              value={draft.note}
              onChange={(e) => change("note", e.target.value)}
            />
          </label>
        </fieldset>
        {!data.periods.length && (
          <p role="status">Crea un periodo con fechas reales antes de guardar.</p>
        )}
        {draft.groupId && draft.periodId && (
          <p role="status" className={groupRoom ? "text-sm text-emerald-600" : "text-sm text-amber-600"}>
            {groupRoom ? "Aula automática del grupo: " + (groupRoomName?.code || groupRoomName?.name || "Configurada") : "Este grupo aún no tiene aula configurada para el periodo. Configúrala en la sección de aulas por grupo."}
          </p>
        )}
        <div className="space-y-3">
          {draft.blocks.map((b, i) => (
            <fieldset key={i} disabled={busy} className="rounded-lg border border-border p-3">
              <legend className="px-1 text-sm font-semibold">Bloque {i + 1}</legend>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Choice
                  label={`Día bloque ${i + 1}`}
                  value={b.day_of_week}
                  onChange={(v) =>
                    setDraft((d) => ({
                      ...d,
                      blocks: d.blocks.map((x, j) =>
                        j === i ? { ...x, day_of_week: v as ScheduleBlock["day_of_week"] } : x,
                      ),
                    }))
                  }
                  options={Object.entries(DAYS).map(([value, label]) => ({ value, label }))}
                />
                {(["start_time", "end_time"] as const).map((key) => (
                  <label key={key} className="grid gap-1 text-sm">
                    {key === "start_time" ? "Inicio" : "Fin"}
                    <Input
                      aria-label={`${key === "start_time" ? "Inicio" : "Fin"} bloque ${i + 1}`}
                      type="time"
                      required
                      value={b[key]}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          blocks: d.blocks.map((x, j) =>
                            j === i ? { ...x, [key]: e.target.value } : x,
                          ),
                        }))
                      }
                    />
                  </label>
                ))}
                <div className="rounded-md border border-border p-3 text-sm">
                  <span className="text-muted-foreground">Aula automática</span>
                  <p className="font-medium">{groupRoomName ? groupRoomName.code + " · " + groupRoomName.name : "Configura el aula del grupo"}</p>
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                disabled={draft.blocks.length === 1}
                onClick={() =>
                  setDraft((d) => ({ ...d, blocks: d.blocks.filter((_, j) => j !== i) }))
                }
              >
                Quitar bloque {i + 1}
              </Button>
            </fieldset>
          ))}
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => setDraft((d) => ({ ...d, blocks: [...d.blocks, emptyBlock()] }))}
        >
          Añadir bloque
        </Button>
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={
              busy || !draft.subjectId || !draft.groupId || !draft.teacherId || !draft.periodId || !groupRoom || draft.blocks.some(b => !b.classroom_id)
            }
            type="submit"
          >
            {busy ? "Guardando…" : "Guardar borrador"}
          </Button>
          <Button disabled={busy} type="button" variant="outline" onClick={onClose}>
            Cerrar editor
          </Button>
        </div>
      </form>
    </Card>
  );
}
import { idMaps } from "@/services/bootstrap";
function TeacherChoice({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled: boolean;
}) {
  return (
    <Choice
      label="Profesor"
      value={value}
      onChange={onChange}
      disabled={disabled}
      options={db()
        .teachers.map((t) => ({
          value: idMaps.teacherIdByCode.get(t.codigo.toUpperCase()) || "",
          label: `${t.nombre} ${t.apellido_paterno} ${t.apellido_materno} · ${t.codigo}`,
        }))
        .filter((t) => !!t.value)}
    />
  );
}
