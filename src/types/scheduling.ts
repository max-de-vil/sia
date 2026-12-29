export type AssignmentStatus = "draft" | "pending_teacher" | "changes_requested" | "agreed" | "confirmed" | "cancelled";
export type ScheduleShift = "morning" | "evening";
export interface AcademicPeriod {
  id: string;
  code: string;
  name: string;
  starts_on: string;
  ends_on: string;
}
export interface Classroom {
  id: string;
  code: string;
  name: string;
}
export interface GroupClassroom { id: string; group_id: string; academic_period_id: string; classroom_id: string; }
export interface TeachingAssignment {
  id: string;
  subject_id: string;
  group_id: string | null;
  teacher_id: string | null;
  academic_period_id: string | null;
  current_revision_id: string | null;
  verification: "verified" | "legacy_unverified";
  status: AssignmentStatus;
  active: boolean;
  legacy_subject_id: string | null;
}
export interface AssignmentRevision {
  id: string;
  assignment_id: string;
  version: number;
  status: AssignmentStatus;
  effective_from: string | null;
  effective_to: string | null;
  note: string;
  response: string | null;
  created_by: string | null;
  sent_at: string | null;
  responded_at: string | null;
  confirmed_at: string | null;
}
export interface AssignmentEvent {
  id: string;
  assignment_id: string;
  revision_id: string | null;
  action: string;
  actor_id: string | null;
  created_at: string;
  details: Record<string, unknown>;
}
export interface ScheduleBlock {
  day_of_week: "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday";
  start_time: string;
  end_time: string;
  classroom_id: string;
}
/** Context owned by the timetable page, never editable inside an assignment. */
export interface AssignmentContext {
  teacherId: string;
  periodId: string;
  shift: ScheduleShift;
  effectiveFrom: string;
  effectiveTo: string;
}
/** One editor invocation represents exactly one timetable cell. */
export interface AssignmentDraft {
  assignmentId?: string;
  revisionId?: string;
  cancelRevisionId?: string;
  cancelRevisionVersion?: number;
  expectedVersion: number;
  subjectId: string;
  groupId: string;
  note: string;
  block: ScheduleBlock;
  /** All selected blocks in one assignment; block remains the first for compatibility. */
  blocks?: ScheduleBlock[];
}
export interface AssignmentEditorState {
  draft: AssignmentDraft;
  context: AssignmentContext;
}
export const STATUS_LABELS: Record<AssignmentStatus, string> = {
  draft: "Borrador",
  pending_teacher: "Flujo anterior (no disponible)",
  changes_requested: "Flujo anterior (no disponible)",
  agreed: "Flujo anterior (no disponible)",
  confirmed: "Confirmada",
  cancelled: "Cancelada",
};
export const DAYS: Record<ScheduleBlock["day_of_week"], string> = {
  monday: "Lunes",
  tuesday: "Martes",
  wednesday: "Miércoles",
  thursday: "Jueves",
  friday: "Viernes",
  saturday: "Sábado",
};
