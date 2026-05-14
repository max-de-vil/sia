import { db, persist, reset as resetDb } from "@/mock/store";
import type { Carrera, Grupo, Schedule, Student, Subject, Teacher } from "@/types";

export const adminService = {
  // Listings
  listStudents: () => db().students,
  listTeachers: () => db().teachers,
  listSubjects: () => db().subjects,
  listSchedules: () => db().schedules,
  listGrupos: () => db().grupos,
  listCarreras: () => db().carreras,

  // Aggregate stats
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

  // CRUD students
  addStudent(s: Student) {
    const d = db();
    if (d.students.find((x) => x.codigo === s.codigo)) throw new Error(`Código duplicado: ${s.codigo}`);
    d.students.push({ activated: false, password: "", ...s });
    persist();
  },
  updateStudent(codigo: string, patch: Partial<Student>) {
    const d = db();
    const i = d.students.findIndex((x) => x.codigo === codigo);
    if (i < 0) throw new Error("Alumno no encontrado");
    d.students[i] = { ...d.students[i], ...patch };
    persist();
  },
  removeStudent(codigo: string) {
    const d = db();
    d.students = d.students.filter((s) => s.codigo !== codigo);
    d.enrollments = d.enrollments.filter((e) => e.alumno_codigo !== codigo);
    persist();
  },

  addTeacher(t: Teacher) {
    const d = db();
    if (d.teachers.find((x) => x.codigo === t.codigo)) throw new Error(`Código duplicado: ${t.codigo}`);
    d.teachers.push({ activated: false, password: "", ...t });
    persist();
  },
  removeTeacher(codigo: string) {
    const d = db();
    d.teachers = d.teachers.filter((t) => t.codigo !== codigo);
    persist();
  },

  addSubject(s: Subject) {
    const d = db();
    if (d.subjects.find((x) => x.clave_materia === s.clave_materia)) throw new Error(`Clave duplicada: ${s.clave_materia}`);
    d.subjects.push(s);
    persist();
  },
  addSchedule(h: Schedule) { db().schedules.push(h); persist(); },
  addCarrera(c: Carrera) {
    const d = db();
    if (d.carreras.find((x) => x.clave === c.clave)) throw new Error(`Clave duplicada: ${c.clave}`);
    d.carreras.push(c); persist();
  },
  addGrupo(g: Grupo) { db().grupos.push(g); persist(); },

  resetAll() { resetDb(); },
};
