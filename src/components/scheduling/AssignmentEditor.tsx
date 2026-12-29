import { useState } from "react";
import { db } from "@/lib/dataStore";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { saveAssignment, refreshAssignments, transitionAssignment } from "@/services/assignmentService";
import { DAYS } from "@/types/scheduling";
import type { AssignmentContext, AssignmentDraft, ScheduleBlock } from "@/types/scheduling";

export function AssignmentEditor({
  initial,
  context,
  onClose,
  onSaved,
  onDeleted,
  onDraftChange,
}: {
  initial: AssignmentDraft;
  context: AssignmentContext;
  onClose: () => void;
  onSaved: (revisionId: string, version: number, draft: AssignmentDraft, context: AssignmentContext) => void;
  onDeleted: (revisionId: string) => void | Promise<void>;
  onDraftChange: (draft: AssignmentDraft) => void;
}) {
  const { user } = useAuth();
  const data = db();
  const [draft, setDraft] = useState<AssignmentDraft>(initial);
  function updateDraft(updater: AssignmentDraft | ((current: AssignmentDraft) => AssignmentDraft)) {
    updateDraft(current => {
      const next = typeof updater === "function" ? updater(current) : updater;
      onDraftChange(next);
      return next;
    });
  }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [subjectQuery, setSubjectQuery] = useState("");
  const blocks: ScheduleBlock[] = draft.blocks?.length ? draft.blocks : [draft.block];
  const [groupQuery, setGroupQuery] = useState("");
  const selected = data.catalog.find((s) => s.id === draft.subjectId);
  const selectedGroup = data.rawGroups.find((g) => g.id === draft.groupId);
  // No ocultar grupos al buscar: mostrar el turno en cada resultado y validar
  // que coincida con el turno del bloque antes de permitir guardar.
  const groups = data.rawGroups;

  const groupRoom = data.groupClassrooms.find(
    (x) => x.group_id === draft.groupId && x.academic_period_id === context.periodId,
  );
  const subjectResults = subjectQuery.trim()
    ? data.catalog
        .filter((s) =>
          `${s.name} ${s.code || ""}`
            .toLocaleLowerCase("es")
            .includes(subjectQuery.trim().toLocaleLowerCase("es")),
        )
        .slice(0, 30)
    : [];
  const groupResults = groupQuery.trim()
    ? groups.filter((g) =>
        `${g.name} ${g.semester}`
          .toLocaleLowerCase("es")
          .includes(groupQuery.trim().toLocaleLowerCase("es")),
      )
    : [];

  function chooseGroup(groupId: string) {
    const room = data.groupClassrooms.find(
      (x) => x.group_id === groupId && x.academic_period_id === context.periodId,
    );
    updateDraft((current) => ({
      ...current,
      groupId,
      block: { ...current.block, classroom_id: room?.classroom_id || "" },
    }));
    setGroupQuery("");
  }

  async function deleteAssignment() {
    if (!user || busy || !draft.cancelRevisionId) return;
    setBusy(true);
    setError("");
    try {
      await transitionAssignment(draft.cancelRevisionId, draft.cancelRevisionVersion ?? draft.expectedVersion, "cancel");
      await refreshAssignments(user.role, user.code);
      onDeleted(draft.cancelRevisionId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String((cause as { message?: string })?.message || cause));
    } finally {
      setBusy(false);
    }
  }

  function removeBlock(blockToRemove: ScheduleBlock) {
    const remaining = blocks.filter(block =>
      !(block.day_of_week === blockToRemove.day_of_week &&
        block.start_time.slice(0,5) === blockToRemove.start_time.slice(0,5) &&
        block.end_time.slice(0,5) === blockToRemove.end_time.slice(0,5))
    );
    updateDraft(current => ({
      ...current,
      block: remaining[0] || current.block,
      blocks: remaining,
    }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!user || busy) return;
    setBusy(true);
    setError("");
    try {
      if (!groupRoom) throw new Error("Configura el aula del grupo para este Calendario antes de asignar.");
      const next = {
        ...draft,
        block: { ...draft.block, classroom_id: groupRoom.classroom_id },
        blocks: blocks.map((block) => ({ ...block, classroom_id: groupRoom.classroom_id })),
      };
      const revisionId = await saveAssignment(next, context);
      await refreshAssignments(user.role, user.code);
      onSaved(revisionId, draft.expectedVersion + 1, next, context);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String((cause as { message?: string })?.message || cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-5">
      <form onSubmit={submit} className="space-y-4">
        <h3 className="text-lg font-semibold">{draft.assignmentId ? "Editar Materia Asignada" : "Asignar Materia"}</h3>
        {draft.assignmentId && <section className="rounded-xl border border-rose-500/50 bg-rose-500/10 p-4 space-y-3">
          <div>
            <p className="font-semibold text-rose-100">Eliminar bloques de este horario</p>
            <p className="text-sm text-rose-100/80">Quita únicamente la hora que está causando el cruce. Después pulsa «Guardar cambios» para registrar la modificación.</p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {blocks.map((block) => <div key={block.day_of_week + "-" + block.start_time} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-400/30 bg-black/10 p-3">
              <span className="text-sm font-medium">{DAYS[block.day_of_week]} · {block.start_time.slice(0, 5)}–{block.end_time.slice(0, 5)}</span>
              {blocks.length > 1
                ? <Button type="button" variant="destructive" size="sm" disabled={busy} onClick={()=>removeBlock(block)}>Quitar este bloque</Button>
                : <span className="text-xs text-muted-foreground">Último bloque</span>}
            </div>)}
          </div>
          {draft.cancelRevisionId && <Button type="button" variant="destructive" disabled={busy} onClick={()=>void deleteAssignment()}>{busy ? "Eliminando…" : "Eliminar asignación completa"}</Button>}
        </section>}
        {!draft.assignmentId && <div className="flex flex-wrap gap-2 text-sm text-muted-foreground">
          {blocks.map((block) => <span key={block.day_of_week + "-" + block.start_time} className="rounded-md border border-border px-2 py-1">{DAYS[block.day_of_week]} · {block.start_time.slice(0, 5)}–{block.end_time.slice(0, 5)}</span>)}
        </div>}
        <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1 text-sm">
            <label htmlFor="subject-search" className="font-medium">Buscar materia</label>
            <Input
              id="subject-search"
              aria-label="Buscar materia"
              placeholder="Escribe el nombre o clave de la materia…"
              value={selected ? selected.name : subjectQuery}
              onChange={(event) => {
                setSubjectQuery(event.target.value);
                if (selected && event.target.value !== selected.name) {
                  updateDraft((current) => ({ ...current, subjectId: "", groupId: "" }));
                  setGroupQuery("");
                }
              }}
            />
            {subjectQuery.trim() && (
              <div className="max-h-40 overflow-y-auto rounded-md border border-border" aria-label="Resultados de materias">
                {subjectResults.map((subject) => (
                  <button
                    type="button"
                    key={subject.id}
                    onClick={() => {
                      updateDraft((current) => ({ ...current, subjectId: subject.id, groupId: "", note: "" }));
                      setGroupQuery("");
                      setSubjectQuery("");
                    }}
                    className="block w-full border-b border-border px-3 py-2 text-left text-sm hover:bg-accent"
                  >
                    {subject.name} · {subject.code || "Sin CRN"} · {subject.semester}°
                  </button>
                ))}
                {!subjectResults.length && <p className="p-3 text-sm text-muted-foreground">No se encontraron materias.</p>}
              </div>
            )}
            {selected && <p className="text-xs text-muted-foreground">Materia seleccionada</p>}
            {subjectQuery && !draft.assignmentId && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setSubjectQuery("")}>Limpiar búsqueda</Button>
            )}
          </div>
          <div className="grid gap-1 text-sm">
            <label htmlFor="group-search" className="font-medium">Buscar grupo</label>
            <Input
              id="group-search"
              aria-label="Buscar grupo"
              placeholder="Escribe para buscar un grupo del turno seleccionado…"
              value={selectedGroup ? `${selectedGroup.semester}° · ${selectedGroup.name} · ${selectedGroup.shift === "morning" ? "Matutino" : "Vespertino"}` : groupQuery}
              onChange={(event) => {
                const value = event.target.value;
                if (selectedGroup && value !== `${selectedGroup.semester}° · ${selectedGroup.name} · ${selectedGroup.shift === "morning" ? "Matutino" : "Vespertino"}`) {
                  updateDraft((current) => ({ ...current, groupId: "" }));
                }
                setGroupQuery(value);
              }}
            />
            {!groups.length && <p className="text-xs text-amber-600">No hay grupos registrados para el turno {context.shift === "morning" ? "matutino" : "vespertino"}.</p>}
            {groupQuery.trim() && (
              <div className="max-h-40 overflow-y-auto rounded-md border border-border" aria-label="Resultados de grupos">
                {groupResults.map((group) => (
                  <button
                    type="button"
                    key={group.id}
                    onClick={() => chooseGroup(group.id)}
                    className="block w-full border-b border-border px-3 py-2 text-left text-sm hover:bg-accent"
                  >
                    {group.semester}° · {group.name} · {group.shift === "morning" ? "Matutino" : "Vespertino"}
                  </button>
                ))}
                {!groupResults.length && <p className="p-3 text-sm text-muted-foreground">{groups.length ? "No se encontró un grupo con ese nombre o semestre." : "No hay grupos registrados en la base de datos."}</p>}
              </div>
            )}
            {selectedGroup && <p className="text-xs text-muted-foreground">Grupo seleccionado: {selectedGroup.semester}° · {selectedGroup.name} · {selectedGroup.shift === "morning" ? "Matutino" : "Vespertino"}</p>}
            {selectedGroup && selectedGroup.shift !== context.shift && <p role="alert" className="text-xs text-amber-600">Este grupo pertenece al turno {selectedGroup.shift === "morning" ? "matutino" : "vespertino"} y el bloque seleccionado es {context.shift === "morning" ? "matutino" : "vespertino"}. No se puede asignar en un turno diferente.</p>}
            {selected && selectedGroup && (selected.career_id !== selectedGroup.career_id || selected.semester !== selectedGroup.semester) && (
              <p role="alert" className="text-xs text-amber-600">La materia es de {selected.semester}° semestre y el grupo es de {selectedGroup.semester}°. Selecciona una materia del mismo semestre y carrera.</p>
            )}
          </div>
        </fieldset>
        {draft.groupId && !groupRoom && (
          <p role="alert" className="text-sm text-amber-600">No se puede guardar todavía: este grupo no tiene un aula asignada para el Calendario seleccionado.</p>
        )}
        {error && <p role="alert" className="text-destructive">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={busy || !blocks.length || !draft.subjectId || !draft.groupId || !selected || !selectedGroup || selected.career_id !== selectedGroup.career_id || selected.semester !== selectedGroup.semester || selectedGroup.shift !== context.shift || !context.teacherId || !context.periodId || !groupRoom}
            type="submit"
            aria-busy={busy}
          >
            {busy ? "Guardando…" : draft.assignmentId ? "Guardar cambios" : "Guardar asignación"}
          </Button>
          <Button disabled={busy} type="button" variant="outline" onClick={onClose}>Cancelar</Button>
        </div>
      </form>
    </Card>
  );
}
