// studentService — lecturas sincrónicas desde el store local (poblado por
// bootstrap desde Supabase). Las mutaciones (enrollStudent) escriben en Supabase.

import { db, patchDb } from "@/lib/dataStore";
import { supabase } from "@/lib/supabase";
import { idMaps } from "@/services/bootstrap";
import type { AttendanceRecord, Schedule, Subject } from "@/types";
import { pct } from "@/utils/attendanceRules";

export function getStudent(code: string) {
  return db().students.find((s) => s.codigo === code) || null;
}

export function listMySubjects(code: string): Subject[] {
  const data = db();
  const claves = data.enrollments
    .filter((e) => e.alumno_codigo === code)
    .map((e) => e.materia_clave);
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
  return listMySubjects(code).map((s) => {
    const recs = data.attendance.filter(
      (a) => a.alumno_codigo === code && a.materia_clave === s.clave_materia,
    );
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

/** Inscribe a un alumno en una materia. Escribe en Supabase y refresca el store. */
export async function enrollStudent(alumno_codigo: string, materia_clave: string) {
  const studentId = idMaps.studentIdByCode.get(alumno_codigo.toUpperCase());
  const subjectId = idMaps.subjectIdByCode.get(materia_clave.toUpperCase());
  if (!studentId || !subjectId) throw new Error("Alumno o materia no encontrados");
  if (db().schedulingReady)
    throw new Error("Las inscripciones se gestionan desde la asignación confirmada.");
  const { error } = await supabase
    .from("enrollments")
    .insert([{ student_id: studentId, subject_id: subjectId }]);
  // 23505 = duplicado, lo ignoramos silenciosamente
  if (error && error.code !== "23505") throw error;
  patchDb((d) => {
    if (
      !d.enrollments.find(
        (e) => e.alumno_codigo === alumno_codigo && e.materia_clave === materia_clave,
      )
    ) {
      d.enrollments.push({ alumno_codigo, materia_clave });
    }
  });
}
