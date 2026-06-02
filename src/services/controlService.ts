// Métricas institucionales calculadas desde el store local (poblado por bootstrap
// desde Supabase). Reutilizable por todas las pantallas de Control Escolar.
import { db } from "@/lib/dataStore";
import type { AttendanceRecord, Student, Subject } from "@/types";
import { pct, standingFor, type AttendanceStanding } from "@/utils/attendanceRules";

export interface AttendanceFilters {
  from?: string; // YYYY-MM-DD
  to?: string;
  carrera?: string;
  grupo?: string;
  grado?: number;
  turno?: "matutino" | "vespertino";
  profesor?: string; // teacher code
  materia?: string; // subject code
}

export interface StudentAttendanceAgg {
  student: Student;
  total: number;
  asistencias: number;
  faltas: number;
  justificadas: number;
  percent: number;
  standing: AttendanceStanding;
  consecutiveAbsences: number;
}

function inRange(date: string, from?: string, to?: string) {
  if (from && date < from) return false;
  if (to && date > to) return false;
  return true;
}

function filterStudents(students: Student[], f: AttendanceFilters) {
  return students.filter((s) =>
    (!f.carrera || s.carrera === f.carrera) &&
    (!f.grupo || s.grupo === f.grupo) &&
    (!f.grado || s.grado === f.grado) &&
    (!f.turno || s.turno === f.turno),
  );
}

function filterSubjects(subjects: Subject[], f: AttendanceFilters) {
  return subjects.filter((s) =>
    (!f.carrera || s.carrera === f.carrera) &&
    (!f.grupo || s.grupo === f.grupo) &&
    (!f.grado || s.semestre === f.grado) &&
    (!f.profesor || s.profesor_codigo === f.profesor) &&
    (!f.materia || s.clave_materia === f.materia),
  );
}

function filterAttendance(att: AttendanceRecord[], f: AttendanceFilters, subjectCodes?: Set<string>, studentCodes?: Set<string>) {
  return att.filter((a) =>
    inRange(a.fecha, f.from, f.to) &&
    (!subjectCodes || subjectCodes.has(a.materia_clave)) &&
    (!studentCodes || studentCodes.has(a.alumno_codigo)),
  );
}

export const controlMetrics = {
  filtered(f: AttendanceFilters = {}) {
    const d = db();
    const students = filterStudents(d.students, f);
    const subjects = filterSubjects(d.subjects, f);
    const subjectCodes = new Set(subjects.map((s) => s.clave_materia));
    const studentCodes = new Set(students.map((s) => s.codigo));
    const attendance = filterAttendance(d.attendance, f, subjectCodes, studentCodes);
    return { students, subjects, attendance, all: d };
  },

  overview(f: AttendanceFilters = {}) {
    const d = db();
    const { attendance } = this.filtered(f);
    const presentes = attendance.filter((a) => a.estado === "asistencia").length;
    const promedio = pct(presentes, attendance.length);
    const perStudent = this.perStudent(f);
    const enRiesgo = perStudent.filter((s) => s.standing !== "ordinario").length;
    const sinOrd = perStudent.filter((s) => s.standing === "sin_derecho").length;
    const sinExt = perStudent.filter((s) => s.percent < 65).length;
    return {
      totalAlumnos: d.students.length,
      totalProfesores: d.teachers.length,
      totalMaterias: d.subjects.length,
      totalGrupos: d.grupos.length,
      totalCarreras: d.carreras.length,
      promedio,
      enRiesgo,
      sinOrdinario: sinOrd,
      sinExtraordinario: sinExt,
    };
  },

  perStudent(f: AttendanceFilters = {}): StudentAttendanceAgg[] {
    const { students, attendance } = this.filtered(f);
    const byStudent = new Map<string, AttendanceRecord[]>();
    for (const a of attendance) {
      const arr = byStudent.get(a.alumno_codigo) ?? [];
      arr.push(a);
      byStudent.set(a.alumno_codigo, arr);
    }
    return students.map((s) => {
      const recs = (byStudent.get(s.codigo) ?? []).sort((a, b) => a.fecha.localeCompare(b.fecha));
      const total = recs.length;
      const asistencias = recs.filter((r) => r.estado === "asistencia").length;
      const faltas = recs.filter((r) => r.estado === "falta").length;
      const justificadas = recs.filter((r) => r.estado === "justificada").length;
      const percent = pct(asistencias, total);
      // consecutivas al final
      let consecutiveAbsences = 0;
      for (let i = recs.length - 1; i >= 0; i--) {
        if (recs[i].estado === "falta") consecutiveAbsences++;
        else break;
      }
      return {
        student: s,
        total,
        asistencias,
        faltas,
        justificadas,
        percent,
        standing: standingFor(percent).key,
        consecutiveAbsences,
      };
    });
  },

  perSubject(f: AttendanceFilters = {}) {
    const d = db();
    const { subjects, attendance } = this.filtered(f);
    return subjects.map((sub) => {
      const recs = attendance.filter((a) => a.materia_clave === sub.clave_materia);
      const enrolled = d.enrollments.filter((e) => e.materia_clave === sub.clave_materia);
      const presentes = recs.filter((r) => r.estado === "asistencia").length;
      const faltas = recs.filter((r) => r.estado === "falta").length;
      const promedio = pct(presentes, recs.length);
      const teacher = d.teachers.find((t) => t.codigo === sub.profesor_codigo);
      const profName = teacher ? `${teacher.nombre} ${teacher.apellido_paterno}` : "—";
      // alumnos en riesgo en esa materia
      const studentAggs = enrolled.map((e) => {
        const studentRecs = recs.filter((r) => r.alumno_codigo === e.alumno_codigo);
        const a = studentRecs.filter((r) => r.estado === "asistencia").length;
        return pct(a, studentRecs.length);
      });
      const riesgo = studentAggs.filter((p) => p < 80).length;
      return {
        subject: sub,
        profesor: profName,
        grupo: sub.grupo,
        inscritos: enrolled.length,
        promedio,
        faltas,
        riesgo,
      };
    });
  },

  // Series temporales para gráficas
  series(f: AttendanceFilters = {}, bucket: "day" | "week" | "month" = "day") {
    const { attendance } = this.filtered(f);
    const map = new Map<string, { total: number; asis: number }>();
    for (const a of attendance) {
      let key = a.fecha;
      if (bucket === "week") {
        const d = new Date(a.fecha);
        const day = d.getUTCDay();
        const monday = new Date(d);
        monday.setUTCDate(d.getUTCDate() - ((day + 6) % 7));
        key = monday.toISOString().slice(0, 10);
      } else if (bucket === "month") {
        key = a.fecha.slice(0, 7);
      }
      const cur = map.get(key) ?? { total: 0, asis: 0 };
      cur.total++;
      if (a.estado === "asistencia") cur.asis++;
      map.set(key, cur);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([fecha, v]) => ({ fecha, percent: pct(v.asis, v.total), total: v.total }));
  },

  // Clasificación oficial de derecho a evaluación
  classifyRights(f: AttendanceFilters = {}) {
    const per = this.perStudent(f);
    const sinRiesgo = per.filter((s) => s.percent >= 90).length;
    const riesgoOrdinario = per.filter((s) => s.percent >= 80 && s.percent < 90).length;
    const sinOrdinario = per.filter((s) => s.percent < 80 && s.percent >= 65).length;
    const sinExtraordinario = per.filter((s) => s.percent < 65).length;
    return { sinRiesgo, riesgoOrdinario, sinOrdinario, sinExtraordinario, total: per.length };
  },
};
