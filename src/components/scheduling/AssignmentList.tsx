import { useState } from "react";
import { db } from "@/lib/dataStore";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { STATUS_LABELS, DAYS } from "@/types/scheduling";
import type { AssignmentDraft, AssignmentRevision, TeachingAssignment } from "@/types/scheduling";
import { permittedActions } from "@/utils/scheduleRules";
import { idMaps } from "@/services/bootstrap";
import { transitionAssignment, refreshAssignments } from "@/services/assignmentService";
const actionLabels: Record<string, string> = {
  send: "Enviar al profesor",
  confirm: "Confirmar y publicar",
  cancel: "Cancelar revisión",
  accept: "Aceptar propuesta",
  request_changes: "Solicitar cambios",
};
export function AssignmentList({
  items,
  onEdit,
  teacher = false,
}: {
  items: TeachingAssignment[];
  onEdit?: (d: AssignmentDraft) => void;
  teacher?: boolean;
}) {
  const { user } = useAuth();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [responses, setResponses] = useState<Record<string, string>>({});
  async function act(r: AssignmentRevision, action: string) {
    if (!user || busy) return;
    if (
      (action === "confirm" || action === "cancel") &&
      !window.confirm(
        action === "confirm"
          ? "¿Publicar el horario acordado? Se comprobarán conflictos y alumnos del grupo."
          : "¿Cancelar esta revisión? No se eliminará el historial.",
      )
    )
      return;
    setBusy(r.id);
    setError("");
    try {
      await transitionAssignment(r.id, r.version, action, responses[r.id] || "");
      await refreshAssignments(user.role, user.code);
    } catch (e) {
      setError(e instanceof Error ? e.message : String((e as { message?: string })?.message || e));
    } finally {
      setBusy("");
    }
  }
  if (!items.length)
    return (
      <Card className="p-6 text-sm">
        {teacher ? "No tienes propuestas pendientes." : "No hay asignaciones para estos filtros."}
      </Card>
    );
  return (
    <div className="space-y-3">
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {items.map((a) => {
        const data = db();
        const s = data.catalog.find((s) => s.id === a.subject_id);
        const g = data.rawGroups.find((g) => g.id === a.group_id);
        const t = data.teachers.find(
          (t) => idMaps.teacherIdByCode.get(t.codigo.toUpperCase()) === a.teacher_id,
        );
        const per = data.periods.find((p) => p.id === a.academic_period_id);
        const revisions = data.revisions
          .filter(
            (r) =>
              r.assignment_id === a.id &&
              (!teacher || ["pending_teacher", "agreed", "changes_requested"].includes(r.status)),
          )
          .sort((a, b) => b.version - a.version);
        return (
          <Card key={a.id} className="p-5 space-y-3">
            <h3 className="font-semibold">
              {s?.name} · {s?.code}
            </h3>
            <p className="text-sm">
              Grupo {g?.name || "Pendiente de verificar"} · {s?.semester}° ·{" "}
              {t ? `${t.nombre} ${t.apellido_paterno} · ${t.codigo}` : "Profesor pendiente"} ·{" "}
              {per?.name || "Periodo sin verificar"}
            </p>
            {a.verification === "legacy_unverified" && (
              <p className="text-sm text-amber-600 dark:text-amber-300">
                Legado sin verificar: se conserva el horario original. Revisa periodo y aulas sin
                alterar historia.
              </p>
            )}
            {revisions.map((r) => (
              <section key={r.id} className="border-t border-border pt-3 space-y-2">
                <p className="text-sm font-medium">
                  Versión {r.version} · {STATUS_LABELS[r.status]}
                  {a.current_revision_id === r.id ? " · Oficial" : ""}
                </p>
                <p className="text-sm text-muted-foreground">
                  {r.effective_from || "Vigencia sin verificar"} →{" "}
                  {r.effective_to || "Sin fecha final"}
                </p>
                {r.note && <p className="text-sm">{r.note}</p>}
                {r.response && <p className="text-sm">Respuesta: {r.response}</p>}
                <ul className="text-sm space-y-1">
                  {data.assignmentBlocks
                    .filter((b) => b.revision_id === r.id)
                    .map((b) => (
                      <li key={b.id}>
                        {DAYS[b.day_of_week]} · {b.start_time.slice(0, 5)}–{b.end_time.slice(0, 5)}{" "}
                        · Aula {b.classroom || "Sin verificar"}
                      </li>
                    ))}
                </ul>
                {teacher && r.status === "pending_teacher" && (
                  <label className="grid gap-1 text-sm">
                    Observación para cambios
                    <textarea
                      className="rounded-md border border-input bg-background p-2"
                      aria-label={`Observación versión ${r.version}`}
                      value={responses[r.id] || ""}
                      onChange={(e) => setResponses({ ...responses, [r.id]: e.target.value })}
                    />
                  </label>
                )}
                <div className="flex flex-wrap gap-2">
                  {permittedActions(r.status, teacher ? "profesor" : "admin").map((action) => (
                    <Button
                      key={action}
                      variant={action === "cancel" ? "outline" : "default"}
                      disabled={!!busy}
                      onClick={() => void act(r, action)}
                    >
                      {busy === r.id ? "Procesando…" : actionLabels[action]}
                    </Button>
                  ))}
                  {onEdit && ["draft", "changes_requested"].includes(r.status) && (
                    <Button
                      variant="outline"
                      disabled={!!busy}
                      onClick={() => onEdit(toDraft(a, r, true))}
                    >
                      Editar borrador
                    </Button>
                  )}
                  {onEdit &&
                    r.id === a.current_revision_id &&
                    !data.revisions.some(
                      (x) =>
                        x.assignment_id === a.id &&
                        ["draft", "pending_teacher", "changes_requested", "agreed"].includes(
                          x.status,
                        ),
                    ) &&
                    a.active && (
                      <Button variant="outline" onClick={() => onEdit(toDraft(a, r, false))}>
                        Proponer nueva revisión
                      </Button>
                    )}
                </div>
                {(r.sent_at || r.responded_at || r.confirmed_at) && (
                  <p className="text-xs text-muted-foreground">
                    Enviada: {r.sent_at || "—"} · Respondida: {r.responded_at || "—"} · Confirmada:{" "}
                    {r.confirmed_at || "—"}
                  </p>
                )}
              </section>
            ))}
            {!teacher && (
              <details className="text-sm">
                <summary>Auditoría</summary>
                <ul>
                  {data.assignmentEvents
                    .filter((e) => e.assignment_id === a.id)
                    .map((e) => (
                      <li key={e.id}>
                        {e.created_at} · {e.action} · Actor {e.actor_id || "Legado"}
                      </li>
                    ))}
                </ul>
              </details>
            )}
          </Card>
        );
      })}
    </div>
  );
}
function toDraft(a: TeachingAssignment, r: AssignmentRevision, edit: boolean): AssignmentDraft {
  return {
    assignmentId: a.id,
    revisionId: edit ? r.id : undefined,
    expectedVersion: edit
      ? r.version
      : Math.max(
          ...db()
            .revisions.filter((x) => x.assignment_id === a.id)
            .map((x) => x.version),
        ),
    subjectId: a.subject_id,
    groupId: a.group_id || "",
    teacherId: a.teacher_id || "",
    periodId: a.academic_period_id || "",
    effectiveFrom: edit ? r.effective_from || "" : "",
    note: edit ? r.note : "",
    blocks: db()
      .assignmentBlocks.filter((b) => b.revision_id === r.id)
      .map((b) => ({
        day_of_week: b.day_of_week,
        start_time: b.start_time.slice(0, 5),
        end_time: b.end_time.slice(0, 5),
        classroom_id: b.classroom_id || "",
      })),
  };
}
