import { supabase } from "@/lib/supabase";
import { db } from "@/lib/dataStore";
import { bootstrapFromSupabase } from "@/services/bootstrap";
import type { Role } from "@/types";
import type { AssignmentContext, AssignmentDraft } from "@/types/scheduling";
import { validateBlocks, validateCalendarDates } from "@/utils/scheduleRules";
export { displaySubjectCode } from "@/utils/catalogIdentity";
export async function refreshAssignments(role: Role, code: string) {
  await bootstrapFromSupabase(role, code);
}
export async function saveAssignment(d: AssignmentDraft, context: AssignmentContext) {
  const blocks = d.blocks?.length ? d.blocks : [d.block];
  const invalid = validateBlocks(blocks);
  if (invalid) throw new Error(invalid);
  const invalidCalendar = validateCalendarDates(context.effectiveFrom, context.effectiveTo);
  if (invalidCalendar) throw new Error(invalidCalendar);
  if (!context.teacherId || !context.periodId) throw new Error("Selecciona profesor y Calendario.");
  const { data, error } = await supabase.rpc("save_assignment_draft", {
    p_assignment: d.assignmentId || null,
    p_revision: d.revisionId || null,
    p_expected: d.expectedVersion,
    p_subject: d.subjectId,
    p_group: d.groupId,
    p_teacher: context.teacherId,
    p_period: context.periodId,
    // Kept only for compatibility with the existing RPC. The server uses the
    // common starts_on/ends_on of academic_periods for every revision.
    p_effective: context.effectiveFrom,
    p_note: d.note,
    p_blocks: blocks,
  });
  if (error) throw error;
  return data as string;
}
export async function confirmTeacherSchedule(teacherId: string, periodId: string) {
  if (!teacherId || !periodId) throw new Error("Selecciona profesor y calendario.");
  const { data, error } = await supabase.rpc("confirm_teacher_schedule", {
    p_teacher: teacherId,
    p_period: periodId,
  });
  if (error) throw error;
  return Number(data ?? 0);
}

export async function transitionAssignment(
  revisionId: string,
  version: number,
  action: string,
  response = "",
) {
  const { error } = await supabase.rpc("assignment_transition", {
    p_revision: revisionId,
    p_expected: version,
    p_action: action,
    p_response: response,
  });
  if (error) throw error;
}
/** Create or reuse the calendar whose code is derived from its real start date. */
export async function ensureCalendar(start: string, end: string) {
  const invalid = validateCalendarDates(start, end);
  if (invalid) throw new Error(invalid);
  const { data, error } = await supabase.rpc("ensure_academic_period", {
    p_start: start,
    p_end: end,
  });
  if (error) throw error;
  return data as string;
}
export async function createPeriod(code: string, name: string, start: string, end: string) {
  const { error } = await supabase.rpc("create_academic_period", {
    p_code: code,
    p_name: name,
    p_start: start,
    p_end: end,
  });
  if (error) throw error;
}
export async function setGroupClassroom(groupId: string, periodId: string, classroomId: string) {
  const { error } = await supabase.rpc("set_group_classroom", { p_group: groupId, p_period: periodId, p_classroom: classroomId });
  if (error) throw error;
}
export async function createRoom(code: string, name: string) {
  const { error } = await supabase.rpc("create_classroom", { p_code: code, p_name: name });
  if (error) throw error;
}
export function resolveSubjectReference(ref: string) {
  const exact = db().subjects.filter((s) => s.clave_materia === ref);
  if (exact.length === 1) return exact[0];
  const legacy = db().subjects.filter((s) => s.catalog_code && s.catalog_code === ref);
  return legacy.length === 1 ? legacy[0] : null;
}
