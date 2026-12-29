import type { AssignmentStatus, ScheduleBlock, ScheduleShift } from "@/types/scheduling";

export const WEEKDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday"] as const;
export const SHIFT_PERIODS: Record<ScheduleShift, readonly (readonly [string, string])[]> = {
  morning: [["07:00", "07:45"], ["07:45", "08:30"], ["08:30", "09:15"], ["10:15", "11:00"], ["11:00", "11:45"], ["11:45", "12:30"]],
  evening: [["14:00", "14:40"], ["14:40", "15:20"], ["15:20", "16:00"], ["17:00", "17:40"], ["17:40", "18:20"], ["18:20", "19:00"]],
};

export function blockForCell(
  day: ScheduleBlock["day_of_week"],
  period: readonly [string, string],
  classroomId = "",
): ScheduleBlock {
  return { day_of_week: day, start_time: period[0], end_time: period[1], classroom_id: classroomId };
}

export function isRealDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function calendarCodeForStart(start: string) {
  if (!isRealDate(start)) return "";
  const month = Number(start.slice(5, 7));
  return `${start.slice(0, 4)}-${month <= 7 ? "A" : "B"}`;
}

export function nextCalendarCode(code: string) {
  const match = /^(\d{4})-(A|B)$/.exec(code.trim().toUpperCase());
  if (!match) return "";
  return match[2] === "A" ? `${match[1]}-B` : `${Number(match[1]) + 1}-A`;
}

export function validateCalendarDates(start: string, end: string) {
  if (!isRealDate(start) || !isRealDate(end)) return "Captura una Fecha de inicio y una Fecha de fin reales.";
  if (start > end) return "La Fecha de inicio debe ser anterior o igual a la Fecha de fin.";
  return null;
}

export function overlaps(a: ScheduleBlock, b: ScheduleBlock) {
  return a.day_of_week === b.day_of_week && a.start_time < b.end_time && b.start_time < a.end_time;
}
export function validateBlocks(blocks: ScheduleBlock[]): string | null {
  if (!blocks.length) return "Agrega al menos un bloque.";
  // A selected cell can also exist in the saved proposal. Treat an exact
  // duplicate as one block; real time overlaps remain invalid.
  const uniqueBlocks = [...new Map(blocks.map((b) => [
    [b.day_of_week, b.start_time.slice(0, 5), b.end_time.slice(0, 5), b.classroom_id].join("|"),
    b,
  ])).values()];
  for (const b of uniqueBlocks) {
    if (
      !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(b.start_time) ||
      !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(b.end_time) ||
      b.end_time <= b.start_time
    )
      return "La hora fin debe ser posterior al inicio.";
    if (!b.classroom_id) return "Selecciona un aula en cada bloque.";
  }
  if (uniqueBlocks.some((a, i) => uniqueBlocks.some((b, j) => j > i && overlaps(a, b))))
    return "Los bloques se solapan entre sí.";
  return null;
}
export function permittedActions(state: AssignmentStatus, role: "admin" | "profesor"): string[] {
  if (role !== "admin" || state !== "draft") return [];
  return ["confirm", "cancel"];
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
