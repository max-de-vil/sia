import { db, persist } from "@/mock/store";
import type { AttendanceRecord, AttendanceStatus, Subject } from "@/types";
import { pct } from "@/utils/attendanceRules";

export function getTeacher(code: string) {
  return db().teachers.find((t) => t.codigo === code) || null;
}

export function listMySubjects(code: string): Subject[] {
  return db().subjects.filter((s) => s.profesor_codigo === code);
}

export function studentsInSubject(materia_clave: string) {
  const data = db();
  const codes = data.enrollments.filter((e) => e.materia_clave === materia_clave).map((e) => e.alumno_codigo);
  return data.students.filter((s) => codes.includes(s.codigo));
}

export function attendanceForSubject(materia_clave: string, fecha?: string): AttendanceRecord[] {
  const data = db();
  return data.attendance.filter(
    (a) => a.materia_clave === materia_clave && (!fecha || a.fecha === fecha),
  );
}

export function recordAttendance(params: {
  alumno_codigo: string;
  materia_clave: string;
  fecha: string;
  estado: AttendanceStatus;
  registrado_por: string;
}): { created: boolean; record: AttendanceRecord } {
  const data = db();
  const existing = data.attendance.find(
    (a) =>
      a.alumno_codigo === params.alumno_codigo &&
      a.materia_clave === params.materia_clave &&
      a.fecha === params.fecha,
  );
  if (existing) {
    existing.estado = params.estado;
    existing.registrado_por = params.registrado_por;
    persist();
    return { created: false, record: existing };
  }
  const rec: AttendanceRecord = {
    id: `at-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    ...params,
  };
  data.attendance.push(rec);
  persist();
  return { created: true, record: rec };
}

export function isEnrolled(alumno_codigo: string, materia_clave: string) {
  return !!db().enrollments.find(
    (e) => e.alumno_codigo === alumno_codigo && e.materia_clave === materia_clave,
  );
}

export interface TeacherSubjectStats {
  subject: Subject;
  totalStudents: number;
  avgPercent: number;
  riskCount: number;
}
export function statsForTeacher(code: string): TeacherSubjectStats[] {
  const data = db();
  return listMySubjects(code).map((subject) => {
    const studs = studentsInSubject(subject.clave_materia);
    const percents = studs.map((s) => {
      const recs = data.attendance.filter((a) => a.alumno_codigo === s.codigo && a.materia_clave === subject.clave_materia);
      const ok = recs.filter((r) => r.estado !== "falta").length;
      return pct(ok, recs.length);
    });
    const avg = percents.length ? Math.round(percents.reduce((a, b) => a + b, 0) / percents.length) : 0;
    return {
      subject,
      totalStudents: studs.length,
      avgPercent: avg,
      riskCount: percents.filter((p) => p < 80).length,
    };
  });
}
