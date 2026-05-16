// adminService — lecturas síncronas del store local + mutaciones contra Supabase.

import { db, patchDb } from "@/lib/dataStore";
import { supabase } from "@/lib/supabase";
import { DAY_UI_TO_DB, idMaps } from "@/services/bootstrap";
import type { Carrera, Grupo, Schedule, Student, Subject, Teacher } from "@/types";

function shiftToDb(s: "matutino" | "vespertino") {
  return s === "matutino" ? "morning" : "evening";
}

export const adminService = {
  // ===== Listings (sync, desde el store) =====
  listStudents: () => db().students,
  listTeachers: () => db().teachers,
  listSubjects: () => db().subjects,
  listSchedules: () => db().schedules,
  listGrupos: () => db().grupos,
  listCarreras: () => db().carreras,

  stats() {
    const d = db();
    return {
      students: d.students.length,
      teachers: d.teachers.length,
      subjects: d.subjects.length,
      carreras: d.carreras.length,
      grupos: d.grupos.length,
      attendanceCount: d.attendance.length,
    };
  },

  // ===== Mutaciones (async, escriben en Supabase + refrescan store) =====
  async addCarrera(c: Carrera) {
    const { data, error } = await supabase
      .from("careers")
      .insert([
        {
          code: c.clave,
          name: c.nombre,
          coordinator: c.coordinador || null,
          department: c.departamento || null,
        },
      ])
      .select()
      .single();
    if (error) throw error;
    idMaps.careerIdByCode.set(c.clave.toUpperCase(), data!.id);
    patchDb((d) => d.carreras.push(c));
  },

  async addGrupo(g: Grupo) {
    const careerId = idMaps.careerIdByCode.get(g.carrera.toUpperCase());
    if (!careerId) throw new Error(`Carrera no encontrada: ${g.carrera}`);
    const { data, error } = await supabase
      .from("groups")
      .insert([
        {
          name: g.grupo,
          career_id: careerId,
          semester: g.semestre,
          shift: shiftToDb(g.turno) as any,
        },
      ])
      .select()
      .single();
    if (error) throw error;
    const key = `${g.carrera}|${g.grupo}|${g.semestre}`.toUpperCase();
    idMaps.groupIdByName.set(key, data!.id);
    patchDb((d) => d.grupos.push(g));
  },

  async addSubject(s: Subject) {
    const careerId = idMaps.careerIdByCode.get(s.carrera.toUpperCase());
    if (!careerId) throw new Error(`Carrera no encontrada: ${s.carrera}`);
    const teacherId = s.profesor_codigo
      ? idMaps.teacherIdByCode.get(s.profesor_codigo.toUpperCase()) ?? null
      : null;
    const groupKey = `${s.carrera}|${s.grupo}|${s.semestre}`.toUpperCase();
    const groupId = idMaps.groupIdByName.get(groupKey) ?? null;
    const { data, error } = await supabase
      .from("subjects")
      .insert([
        {
          code: s.clave_materia,
          name: s.nombre,
          career_id: careerId,
          semester: s.semestre,
          teacher_id: teacherId,
          group_id: groupId,
          classroom: s.aula || null,
        },
      ])
      .select()
      .single();
    if (error) throw error;
    idMaps.subjectIdByCode.set(s.clave_materia.toUpperCase(), data!.id);
    patchDb((d) => d.subjects.push(s));
  },

  async addSchedule(h: Schedule) {
    const subjectId = idMaps.subjectIdByCode.get(h.materia_clave.toUpperCase());
    if (!subjectId) throw new Error(`Materia no encontrada: ${h.materia_clave}`);
    const dbDay = DAY_UI_TO_DB[h.dia];
    const { error } = await supabase
      .from("schedules")
      .insert([
        {
          subject_id: subjectId,
          day_of_week: dbDay as any,
          start_time: h.hora_inicio,
          end_time: h.hora_fin,
          classroom: h.aula || null,
        },
      ]);
    if (error) throw error;
    patchDb((d) => d.schedules.push(h));
  },

  /**
   * Crea/actualiza profile + student (idempotente vía RPC server-side).
   * Garantiza la fila en students aunque el profile ya exista.
   */
  async addStudent(s: Student) {
    const { data: studentId, error } = await supabase.rpc("upsert_student", {
      p_code: s.codigo,
      p_email: s.correo,
      p_first_name: s.nombre,
      p_last_name_paternal: s.apellido_paterno,
      p_last_name_maternal: s.apellido_materno || "",
      p_career_code: s.carrera,
      p_group_name: s.grupo,
      p_semester: s.grado,
      p_shift: shiftToDb(s.turno) as any,
      p_status: s.estatus,
    });
    if (error) throw error;
    idMaps.studentIdByCode.set(s.codigo.toUpperCase(), studentId as string);
    patchDb((d) => {
      const idx = d.students.findIndex((x) => x.codigo === s.codigo);
      const next = { ...s, activated: false };
      if (idx >= 0) d.students[idx] = next;
      else d.students.push(next);
    });
  },

  async addTeacher(t: Teacher) {
    const { data: teacherId, error } = await supabase.rpc("upsert_teacher", {
      p_code: t.codigo,
      p_email: t.correo,
      p_first_name: t.nombre,
      p_last_name_paternal: t.apellido_paterno,
      p_last_name_maternal: t.apellido_materno || "",
      p_department: t.departamento || "",
      p_status: t.estatus,
    });
    if (error) throw error;
    idMaps.teacherIdByCode.set(t.codigo.toUpperCase(), teacherId as string);
    patchDb((d) => {
      const idx = d.teachers.findIndex((x) => x.codigo === t.codigo);
      const next = { ...t, activated: false };
      if (idx >= 0) d.teachers[idx] = next;
      else d.teachers.push(next);
    });
  },

  /** Reset NO disponible: los datos viven en Supabase. */
  resetAll() {
    throw new Error("Operación no soportada: los datos viven en Supabase.");
  },
};
