import { supabase } from "@/lib/supabase";
import { db } from "@/lib/dataStore";
import { bootstrapFromSupabase } from "@/services/bootstrap";
import type { Role } from "@/types";
import type { AssignmentDraft } from "@/types/scheduling";
import { validateBlocks } from "@/utils/scheduleRules";
export async function refreshAssignments(role: Role, code: string) {
  await bootstrapFromSupabase(role, code);
}
export async function saveAssignment(d: AssignmentDraft) {
  const invalid = validateBlocks(d.blocks);
  if (invalid) throw new Error(invalid);
  const { data, error } = await supabase.rpc("save_assignment_draft", {
    p_assignment: d.assignmentId || null,
    p_revision: d.revisionId || null,
    p_expected: d.expectedVersion,
    p_subject: d.subjectId,
    p_group: d.groupId,
    p_teacher: d.teacherId,
    p_period: d.periodId,
    p_effective: d.effectiveFrom,
    p_note: d.note,
    p_blocks: d.blocks,
  });
  if (error) throw error;
  return data as string;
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
export async function createPeriod(code: string, name: string, start: string, end: string) {
  const { error } = await supabase.rpc("create_academic_period", {
    p_code: code,
    p_name: name,
    p_start: start,
    p_end: end,
  });
  if (error) throw error;
}
export async function createRoom(code: string, name: string) {
  const { error } = await supabase.rpc("create_classroom", { p_code: code, p_name: name });
  if (error) throw error;
}
export function displaySubjectCode(s: { catalog_code?: string; clave_materia: string }) {
  return s.catalog_code || s.clave_materia;
}
export function resolveSubjectReference(ref: string) {
  const exact = db().subjects.filter((s) => s.clave_materia === ref);
  if (exact.length === 1) return exact[0];
  const legacy = db().subjects.filter((s) => displaySubjectCode(s) === ref);
  return legacy.length === 1 ? legacy[0] : null;
}
