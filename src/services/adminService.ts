// adminService — lecturas síncronas del store local + mutaciones contra Supabase.

import { db, patchDb } from "@/lib/dataStore";
import { supabase } from "@/lib/supabase";
import { DAY_UI_TO_DB, idMaps, bootstrapFromSupabase } from "@/services/bootstrap";
import type { Carrera, Grupo, Schedule, Student, Subject, Teacher } from "@/types";
import { catalogCodeForWrite } from "@/utils/catalogIdentity";

function shiftToDb(s: "matutino" | "vespertino") {
  return s === "matutino" ? "morning" : "evening";
}

export const adminService = {
  // ===== Listings (sync, desde el store) =====
  listStudents: () => db().students,
  listTeachers: () => db().teachers,
  listSubjects: (): Subject[] =>
    db().schedulingReady
      ? db().catalog.map((s) => ({
          clave_materia: s.id,
          subject_id: s.id,
          catalog_code: s.code,
          nombre: s.name,
          carrera:
            db().carreras.find(
              (c) => idMaps.careerIdByCode.get(c.clave.toUpperCase()) === s.career_id,
            )?.clave || "",
          semestre: s.semester,
          grupo: "",
          profesor_codigo: "",
          aula: "",
        }))
      : db().subjects,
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
          shift: shiftToDb(g.turno),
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
    const code = catalogCodeForWrite(s);
    if (db().schedulingReady) {
      if (s.grupo || s.profesor_codigo || s.aula)
        throw new Error(
          "Importa solo el catálogo; grupo, profesor y aula se acuerdan en Asignación de horarios.",
        );
      const career = idMaps.careerIdByCode.get(s.carrera.toUpperCase());
      if (!career) throw new Error("Carrera no encontrada");
      const { error } = await supabase.rpc("save_catalog_subject", {
        p_code: code,
        p_name: s.nombre,
        p_career: career,
        p_semester: s.semestre,
      });
      if (error) throw error;
      await bootstrapFromSupabase("admin", "");
      return;
    }
    if (!code)
      throw new Error(
        "Las materias sin CRN requieren la migración revisada del catálogo; no se usarán códigos ficticios ni el importador antiguo.",
      );
    const { data: subjectId, error } = await supabase.rpc("upsert_subject", {
      p_code: code,
      p_name: s.nombre,
      p_career_code: s.carrera,
      p_semester: s.semestre,
      p_group_name: s.grupo || "",
      p_teacher_code: s.profesor_codigo || "",
      p_classroom: s.aula || "",
    });
    if (error) throw error;
    idMaps.subjectIdByCode.set(s.clave_materia.toUpperCase(), subjectId as string);
    patchDb((d) => {
      const idx = d.subjects.findIndex((x) => x.clave_materia === s.clave_materia);
      if (idx >= 0) d.subjects[idx] = s;
      else d.subjects.push(s);
    });
  },

  async addSchedule(h: Schedule) {
    if (db().schedulingReady)
      throw new Error("Los horarios requieren una propuesta acordada; usa Asignación de horarios.");
    const subjectId = idMaps.subjectIdByCode.get(h.materia_clave.toUpperCase());
    if (!subjectId) throw new Error(`Materia no encontrada: ${h.materia_clave}`);
    const dbDay = DAY_UI_TO_DB[h.dia];
    const { error } = await supabase.from("schedules").insert([
      {
        subject_id: subjectId,
        day_of_week: dbDay,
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
      p_shift: shiftToDb(s.turno),
      p_status: s.estatus,
      p_tutor_nombre: s.tutor_nombre ?? null,
      p_tutor_parentesco: s.tutor_parentesco ?? null,
      p_tutor_telefono: s.tutor_telefono ?? null,
    });
    if (error) throw error;
    idMaps.studentIdByCode.set(s.codigo.toUpperCase(), studentId as string);
    patchDb((d) => {
      const idx = d.students.findIndex((x) => x.codigo === s.codigo);
      const next = { ...s, activated: idx >= 0 ? d.students[idx].activated : false };
      if (idx >= 0) d.students[idx] = next;
      else d.students.push(next);
    });
  },

  async updateStudentTutor(
    codigo: string,
    tutor_nombre: string | null,
    tutor_parentesco: string | null,
    tutor_telefono: string | null,
  ) {
    const { error } = await supabase.rpc("update_student_tutor", {
      p_code: codigo,
      p_tutor_nombre: tutor_nombre ?? "",
      p_tutor_parentesco: tutor_parentesco ?? "",
      p_tutor_telefono: tutor_telefono ?? "",
    });
    if (error) throw error;
    patchDb((d) => {
      const idx = d.students.findIndex((x) => x.codigo === codigo);
      if (idx >= 0) {
        d.students[idx] = {
          ...d.students[idx],
          tutor_nombre: tutor_nombre || null,
          tutor_parentesco: tutor_parentesco || null,
          tutor_telefono: tutor_telefono || null,
        };
      }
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
