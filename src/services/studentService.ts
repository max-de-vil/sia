import { db, persist } from "@/mock/store";
import type { AttendanceRecord, Schedule, Subject } from "@/types";
import { pct } from "@/utils/attendanceRules";

export function getStudent(code: string) {
  return db().students.find((s) => s.codigo === code) || null;
}

export function listMySubjects(code: string): Subject[] {
  const data = db();
  const claves = data.enrollments.filter((e) => e.alumno_codigo === code).map((e) => e.materia_clave);
  return data.subjects.filter((s) => claves.includes(s.clave_materia));
}

export interface SubjectStats {
  subject: Subject;
  total: number;
  asistencias: number;
  faltas: number;
  justificadas: number;
  percent: number;
  schedule: Schedule[];
}

export function statsForStudent(code: string): SubjectStats[] {
  const data = db();
  const subjects = listMySubjects(code);
  return subjects.map((s) => {
    const recs = data.attendance.filter((a) => a.alumno_codigo === code && a.materia_clave === s.clave_materia);
    const asistencias = recs.filter((r) => r.estado === "asistencia").length;
    const faltas = recs.filter((r) => r.estado === "falta").length;
    const justificadas = recs.filter((r) => r.estado === "justificada").length;
    const total = recs.length;
    return {
      subject: s,
      total,
      asistencias,
      faltas,
      justificadas,
      percent: pct(asistencias + justificadas, total),
      schedule: data.schedules.filter((sc) => sc.materia_clave === s.clave_materia),
    };
  });
}

export function globalPercent(code: string): number {
  const data = db();
  const recs = data.attendance.filter((a) => a.alumno_codigo === code);
  const ok = recs.filter((r) => r.estado !== "falta").length;
  return pct(ok, recs.length);
}

export function historyForStudent(code: string): AttendanceRecord[] {
  return db()
    .attendance.filter((a) => a.alumno_codigo === code)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}

export function enrollStudent(alumno_codigo: string, materia_clave: string) {
  const data = db();
  if (!data.enrollments.find((e) => e.alumno_codigo === alumno_codigo && e.materia_clave === materia_clave)) {
    data.enrollments.push({ alumno_codigo, materia_clave });
    persist();
  }
}
