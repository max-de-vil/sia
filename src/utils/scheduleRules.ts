import type { AssignmentStatus, ScheduleBlock } from "@/types/scheduling";
export function overlaps(a: ScheduleBlock, b: ScheduleBlock) {
  return a.day_of_week === b.day_of_week && a.start_time < b.end_time && b.start_time < a.end_time;
}
export function validateBlocks(blocks: ScheduleBlock[]): string | null {
  if (!blocks.length) return "Agrega al menos un bloque.";
  for (const b of blocks) {
    if (
      !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(b.start_time) ||
      !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(b.end_time) ||
      b.end_time <= b.start_time
    )
      return "La hora fin debe ser posterior al inicio.";
    if (!b.classroom_id) return "Selecciona un aula en cada bloque.";
  }
  if (blocks.some((a, i) => blocks.some((b, j) => j > i && overlaps(a, b))))
    return "Los bloques se solapan entre sí.";
  return null;
}
export function permittedActions(state: AssignmentStatus, role: "admin" | "profesor"): string[] {
  if (role === "admin")
    return state === "draft"
      ? ["send", "cancel"]
      : state === "agreed"
        ? ["confirm", "cancel"]
        : state === "cancelled"
          ? []
          : ["cancel"];
  return state === "pending_teacher" ? ["accept", "request_changes"] : [];
}
export function referenceFor(
  subjectId: string,
  assignmentId: string | null | undefined,
  legacyCode: string | null,
) {
  return assignmentId || legacyCode || subjectId;
}
export function revisionApplies(
  from: string | null | undefined,
  to: string | null | undefined,
  date: string,
) {
  return (!from || from <= date) && (!to || to >= date);
}
