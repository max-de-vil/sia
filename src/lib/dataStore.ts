import type {
  AcademicPeriod,
  Classroom,
  TeachingAssignment,
  AssignmentRevision,
  AssignmentEvent,
  GroupClassroom,
} from "@/types/scheduling";
import type { SubjectRow, GroupRow, TeacherRow, ScheduleRow } from "@/types/db";
// Tipos derivados del esquema Supabase reutilizados por la UI con shape "mock".
// El bootstrap (src/services/bootstrap.ts) carga desde Supabase y popula este store.
// Las páginas siguen leyendo de forma síncrona vía db().

import type {
  Admin,
  AttendanceRecord,
  Carrera,
  Enrollment,
  Grupo,
  Schedule,
  Student,
  Subject,
  Teacher,
} from "@/types";

export interface DB {
  schedulingReady: boolean;
  periods: AcademicPeriod[];
  classrooms: Classroom[];
  assignments: TeachingAssignment[];
  revisions: AssignmentRevision[];
  assignmentEvents: AssignmentEvent[];
  groupClassrooms: GroupClassroom[];
  catalog: SubjectRow[];
  rawGroups: GroupRow[];
  rawTeachers: TeacherRow[];
  assignmentBlocks: ScheduleRow[];
  carreras: Carrera[];
  grupos: Grupo[];
  students: Student[];
  teachers: Teacher[];
  admins: Admin[];
  subjects: Subject[];
  schedules: Schedule[];
  enrollments: Enrollment[];
  attendance: AttendanceRecord[];
}

function emptyDB(): DB {
  return {
    schedulingReady: false,
    periods: [],
    classrooms: [],
    assignments: [],
    revisions: [],
    assignmentEvents: [],
    groupClassrooms: [],
    catalog: [],
    rawGroups: [],
    rawTeachers: [],
    assignmentBlocks: [],
    carreras: [],
    grupos: [],
    students: [],
    teachers: [],
    admins: [],
    subjects: [],
    schedules: [],
    enrollments: [],
    attendance: [],
  };
}

let _db: DB = emptyDB();
const listeners = new Set<() => void>();

export function db(): DB {
  return _db;
}

export function replaceDb(next: Partial<DB>) {
  _db = { ..._db, ...next };
  notify();
}

export function patchDb(mutator: (cur: DB) => void) {
  mutator(_db);
  notify();
}

export function resetDb() {
  _db = emptyDB();
  notify();
}

export function subscribeDb(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function notify() {
  for (const l of listeners) l();
}

// Para componentes que necesitan re-renderizar cuando cambia el store.
import { useEffect, useState } from "react";
export function useDbVersion() {
  const [v, setV] = useState(0);
  useEffect(() => subscribeDb(() => setV((n) => n + 1)), []);
  return v;
}

// Mantiene compatibilidad con el código mock anterior.
export function persist() {
  /* no-op: el estado de verdad vive en Supabase */
}
