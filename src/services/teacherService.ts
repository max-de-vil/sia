// teacherService — lecturas sync del store local + escritura a Supabase para
// recordAttendance (write-through).

import { db, patchDb } from "@/lib/dataStore";
import { supabase } from "@/lib/supabase";
import { idMaps, STATUS_UI_TO_DB } from "@/services/bootstrap";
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
  const codes = data.enrollments
    .filter((e) => e.materia_clave === materia_clave)
    .map((e) => e.alumno_codigo);
  return data.students.filter((s) => codes.includes(s.codigo));
}

export function attendanceForSubject(materia_clave: string, fecha?: string): AttendanceRecord[] {
  const data = db();
  return data.attendance.filter(
    (a) => a.materia_clave === materia_clave && (!fecha || a.fecha === fecha),
  );
}

export function isEnrolled(alumno_codigo: string, materia_clave: string) {
  return !!db().enrollments.find(
    (e) => e.alumno_codigo === alumno_codigo && e.materia_clave === materia_clave,
  );
}

/**
 * Registra/actualiza asistencia en Supabase y luego en el store local.
 * Compatible con la firma sincrónica que usaba el mock (devuelve Promise).
 */
export async function recordAttendance(params: {
  alumno_codigo: string;
  materia_clave: string;
  fecha: string;
  estado: AttendanceStatus;
  registrado_por: string;
  mode?: "new" | "edit";
}): Promise<{ created: boolean; record: AttendanceRecord }> {
  const today = new Date();
  const todayKey = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");
  if (params.mode !== "edit" && params.fecha !== todayKey) {
    throw new Error("El pase de lista solo se puede registrar para la fecha de hoy.");
  }

  const studentId = idMaps.studentIdByCode.get(params.alumno_codigo.toUpperCase());
  const subjectId = idMaps.subjectIdByCode.get(params.materia_clave.toUpperCase());
  const assignmentId = idMaps.assignmentIdByReference.get(params.materia_clave.toUpperCase());
  if (db().schedulingReady && !assignmentId)
    throw new Error("Selecciona una impartición concreta.");
  const teacherId = idMaps.teacherIdByCode.get(params.registrado_por.toUpperCase()) ?? null;
  if (!studentId || !subjectId) throw new Error("Alumno o materia no encontrados");

  let existingQuery = supabase
    .from("attendances")
    .select("id")
    .eq("student_id", studentId)
    .eq("attendance_date", params.fecha);
  existingQuery = assignmentId
    ? existingQuery.eq("assignment_id", assignmentId)
    : existingQuery.eq("subject_id", subjectId);
  const { data: existing, error: existingErr } = await existingQuery.maybeSingle();
  if (existingErr) throw existingErr;

  const dbStatus = STATUS_UI_TO_DB[params.estado];
  let recordId: string;
  let created: boolean;

  if (existing && params.mode !== "edit") {
    throw new Error(
      "La asistencia de hoy ya fue registrada. Si necesitas corregirla, utiliza Editar asistencias en el historial.",
    );
  }
  // En modo edit se actualiza si existe y se crea si falta. Esto permite
  // repetir una sesión incompleta sin duplicar registros ya guardados.

  if (existing) {
    // .select() obliga a Supabase a devolver las filas afectadas; si RLS
    // bloquea el UPDATE el array viene vacío y lo convertimos en error
    // (de lo contrario el cambio se vería en la UI pero no persistiría).
    const { data: updated, error } = await supabase
      .from("attendances")
      .update({
        status: dbStatus,
        registered_by: teacherId,
        check_in_time: new Date().toISOString(),
      })
      .eq("id", existing.id)
      .select("id");
    if (error) throw error;
    if (!updated || updated.length === 0) {
      throw new Error("No se pudo actualizar la asistencia (sin permiso).");
    }
    recordId = existing.id;
    created = false;
  } else {
    const { data, error } = await supabase
      .from("attendances")
      .insert([
        {
          student_id: studentId,
          subject_id: subjectId,
          ...(assignmentId ? { assignment_id: assignmentId } : {}),
          attendance_date: params.fecha,
          status: dbStatus,
          registered_by: teacherId,
          check_in_time: new Date().toISOString(),
        },
      ])
      .select("id")
      .single();
    if (error) throw error;
    recordId = data!.id;
    created = true;
  }

  const newRec: AttendanceRecord = { id: recordId, ...params, assignment_id: assignmentId };
  patchDb((d) => {
    const idx = d.attendance.findIndex(
      (a) =>
        a.alumno_codigo === params.alumno_codigo &&
        a.materia_clave === params.materia_clave &&
        a.fecha === params.fecha,
    );
    if (idx >= 0) d.attendance[idx] = newRec;
    else d.attendance.push(newRec);
  });

  return { created, record: newRec };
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
      const recs = data.attendance.filter(
        (a) => a.alumno_codigo === s.codigo && a.materia_clave === subject.clave_materia,
      );
      const ok = recs.filter((r) => r.estado !== "falta").length;
      return pct(ok, recs.length);
    });
    const avg = percents.length
      ? Math.round(percents.reduce((a, b) => a + b, 0) / percents.length)
      : 0;
    return {
      subject,
      totalStudents: studs.length,
      avgPercent: avg,
      riskCount: percents.filter((p) => p < 80).length,
    };
  });
}
