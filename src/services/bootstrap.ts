// Bootstrap: carga toda la información relevante desde Supabase al store local
// para que la UI sincrónica existente siga funcionando sin cambios visuales.
//
// Se invoca desde AuthContext al detectar una sesión válida. Las mutaciones
// (asistencia, CSV import) escriben en Supabase y luego refrescan el store.

import { supabase } from "@/lib/supabase";
import { replaceDb, resetDb } from "@/lib/dataStore";
import type {
  AcademicPeriod,
  Classroom,
  TeachingAssignment,
  AssignmentRevision,
  AssignmentEvent,
  GroupClassroom,
} from "@/types/scheduling";
import type {
  AttendanceRecord,
  Carrera,
  Enrollment,
  Grupo,
  Role,
  Schedule,
  Student,
  Subject,
  Teacher,
} from "@/types";
import type {
  AttendanceRow,
  CareerRow,
  DirectoryRow,
  EnrollmentRow,
  GroupRow,
  ScheduleRow,
  StudentContactRow,
  StudentRow,
  SubjectRow,
  TeacherRow,
} from "@/types/db";

const DAY_DB_TO_UI: Record<string, Schedule["dia"]> = {
  monday: "lunes",
  tuesday: "martes",
  wednesday: "miércoles",
  thursday: "jueves",
  friday: "viernes",
  saturday: "sábado",
};
export const DAY_UI_TO_DB: Record<Schedule["dia"], string> = {
  lunes: "monday",
  martes: "tuesday",
  miércoles: "wednesday",
  jueves: "thursday",
  viernes: "friday",
  sábado: "saturday",
};

const STATUS_DB_TO_UI: Record<string, AttendanceRecord["estado"]> = {
  present: "asistencia",
  absent: "falta",
  justified: "justificada",
};
export const STATUS_UI_TO_DB: Record<AttendanceRecord["estado"], string> = {
  asistencia: "present",
  falta: "absent",
  justificada: "justified",
};

const SHIFT_DB_TO_UI: Record<string, "matutino" | "vespertino"> = {
  morning: "matutino",
  evening: "vespertino",
};

// Caches uuid<->code para mutaciones
export const idMaps = {
  profileIdByCode: new Map<string, string>(),
  studentIdByCode: new Map<string, string>(),
  teacherIdByCode: new Map<string, string>(),
  subjectIdByCode: new Map<string, string>(),
  assignmentIdByReference: new Map<string, string>(),
  careerIdByCode: new Map<string, string>(),
  groupIdByName: new Map<string, string>(), // key = `${career_code}|${name}|${semester}`
};

function resetIdMaps() {
  idMaps.profileIdByCode.clear();
  idMaps.studentIdByCode.clear();
  idMaps.teacherIdByCode.clear();
  idMaps.subjectIdByCode.clear();
  idMaps.assignmentIdByReference.clear();
  idMaps.careerIdByCode.clear();
  idMaps.groupIdByName.clear();
}

export async function bootstrapFromSupabase(role: Role, currentCode: string) {
  resetIdMaps();

  const [
    careersRes,
    groupsRes,
    directoryRes,
    selfEmailRes,
    staffEmailsRes,
    studentsRes,
    studentContactsRes,
    teachersRes,
    subjectsRes,
    schedulesRes,
    enrollmentsRes,
    attendancesRes,
  ] = await Promise.all([
    supabase.from("careers").select("*"),
    supabase.from("groups").select("*"),
    supabase.from("v_directory_public").select("*"),
    supabase.rpc("my_profile_email"),
    supabase.rpc("staff_list_profile_emails"),
    supabase.from("students").select("*"),
    supabase.from("student_contacts").select("*"),
    supabase.from("teachers").select("*"),
    supabase.from("subjects").select("*"),
    supabase.from("schedules").select("*"),
    supabase.from("enrollments").select("*"),
    supabase.from("attendances").select("*"),
  ]);

  const schedulingResults = await Promise.all([
    supabase.from("academic_periods").select("*"),
    supabase.from("classrooms").select("*"),
    supabase.from("teaching_assignments").select("*"),
    supabase.from("assignment_revisions").select("*"),
    supabase.from("assignment_events").select("*"),
    supabase.from("group_classrooms").select("*"),
  ]);
  const schedulingError = schedulingResults.find((r) => r.error)?.error;
  const notInstalled = schedulingError && ["42P01", "PGRST205"].includes(schedulingError.code);
  if (schedulingError && !notInstalled) throw schedulingError;
  const schedulingReady = !schedulingError;
  const periods = (schedulingResults[0].data ?? []) as AcademicPeriod[];
  const classrooms = (schedulingResults[1].data ?? []) as Classroom[];
  const assignments = (schedulingResults[2].data ?? []) as TeachingAssignment[];
  const revisions = (schedulingResults[3].data ?? []) as AssignmentRevision[];
  const assignmentEvents = (schedulingResults[4].data ?? []) as AssignmentEvent[];
  const groupClassrooms = (schedulingResults[5].data ?? []) as GroupClassroom[];

  const firstErr =
    careersRes.error ||
    groupsRes.error ||
    directoryRes.error ||
    // selfEmailRes / staffEmailsRes / studentContactsRes pueden venir vacíos
    // por RLS (alumno/profesor no son staff); no es error fatal.
    studentsRes.error ||
    teachersRes.error ||
    subjectsRes.error ||
    schedulesRes.error ||
    enrollmentsRes.error ||
    attendancesRes.error;
  if (firstErr) throw firstErr;

  const careerRows = (careersRes.data ?? []) as CareerRow[];
  const groupRows = (groupsRes.data ?? []) as GroupRow[];
  const directoryRows = (directoryRes.data ?? []) as DirectoryRow[];
  const studentRows = (studentsRes.data ?? []) as StudentRow[];
  const studentContactRows = (studentContactsRes.data ?? []) as StudentContactRow[];
  const teacherRows = (teachersRes.data ?? []) as TeacherRow[];
  const subjectRows = (subjectsRes.data ?? []) as SubjectRow[];
  const scheduleRows = (schedulesRes.data ?? []) as ScheduleRow[];
  const enrollmentRows = (enrollmentsRes.data ?? []) as EnrollmentRow[];
  const attendanceRows = (attendancesRes.data ?? []) as AttendanceRow[];

  // Mapa id→email: combina self (siempre disponible) + staff (vacío para
  // roles no-staff). Cualquier id ausente queda con email "".
  const emailById = new Map<string, string>();
  const selfRows = (selfEmailRes.data ?? []) as Array<{ id: string; email: string }>;
  const staffRows = (staffEmailsRes.data ?? []) as Array<{ id: string; email: string }>;
  for (const r of staffRows) emailById.set(r.id, r.email);
  for (const r of selfRows) emailById.set(r.id, r.email);

  // ---- Directorio: v_directory_public da nombres/códigos sin email;
  // emailById agrega el email solo cuando RLS/funciones lo autorizan.
  type DirEntry = {
    id: string;
    code: string;
    role: DirectoryRow["role"];
    first_name: string;
    last_name_paternal: string;
    last_name_maternal: string | null;
    email: string;
    auth_user_id: string | null;
  };
  const dirById = new Map<string, DirEntry>();
  for (const d of directoryRows) {
    dirById.set(d.id, {
      id: d.id,
      code: d.code,
      role: d.role,
      first_name: d.first_name,
      last_name_paternal: d.last_name_paternal,
      last_name_maternal: d.last_name_maternal,
      email: emailById.get(d.id) ?? "",
      auth_user_id: d.activated ? "__activated__" : null,
    });
  }
  for (const e of dirById.values()) {
    idMaps.profileIdByCode.set(e.code.toUpperCase(), e.id);
  }

  const tutorByStudentId = new Map<string, StudentContactRow>(
    studentContactRows.map((c) => [c.student_id, c]),
  );

  const carreras: Carrera[] = careerRows.map((c) => {
    idMaps.careerIdByCode.set(c.code.toUpperCase(), c.id);
    return {
      clave: c.code,
      nombre: c.name,
      coordinador: c.coordinator ?? "",
      departamento: c.department ?? "",
    };
  });

  const careerById = new Map(careerRows.map((c) => [c.id, c]));
  const grupos: Grupo[] = groupRows.map((g) => {
    const carrera = careerById.get(g.career_id);
    const key = `${carrera?.code ?? ""}|${g.name}|${g.semester}`;
    idMaps.groupIdByName.set(key.toUpperCase(), g.id);
    return {
      grupo: g.name,
      carrera: carrera?.code ?? "",
      semestre: g.semester,
      turno: SHIFT_DB_TO_UI[g.shift] ?? "matutino",
    };
  });

  const groupById = new Map(groupRows.map((g) => [g.id, g]));
  const students: Student[] = studentRows
    .map((s) => {
      const p = dirById.get(s.profile_id);
      if (!p) return null;
      idMaps.studentIdByCode.set(p.code.toUpperCase(), s.id);
      const carrera = careerById.get(s.career_id);
      const grupo = groupById.get(s.group_id);
      const tutor = tutorByStudentId.get(s.id);
      return {
        codigo: p.code,
        nombre: p.first_name,
        apellido_paterno: p.last_name_paternal,
        apellido_materno: p.last_name_maternal ?? "",
        correo: p.email,
        carrera: carrera?.code ?? "",
        grado: s.semester,
        grupo: grupo?.name ?? "",
        turno: SHIFT_DB_TO_UI[s.shift] ?? "matutino",
        estatus: (s.status as Student["estatus"]) ?? "activo",
        activated: !!p.auth_user_id,
        tutor_nombre: tutor?.tutor_nombre ?? null,
        tutor_parentesco: tutor?.tutor_parentesco ?? null,
        tutor_telefono: tutor?.tutor_telefono ?? null,
      } as Student;
    })
    .filter((x): x is Student => !!x);

  const teachers: Teacher[] = teacherRows
    .map((t) => {
      const p = dirById.get(t.profile_id);
      if (!p) return null;
      idMaps.teacherIdByCode.set(p.code.toUpperCase(), t.id);
      return {
        codigo: p.code,
        nombre: p.first_name,
        apellido_paterno: p.last_name_paternal,
        apellido_materno: p.last_name_maternal ?? "",
        correo: p.email,
        departamento: t.department ?? "",
        estatus: (t.status as Teacher["estatus"]) ?? "activo",
        activated: !!p.auth_user_id,
      } as Teacher;
    })
    .filter((x): x is Teacher => !!x);

  const studentCodeById = new Map<string, string>();
  studentRows.forEach((s) => {
    const p = dirById.get(s.profile_id);
    if (p) studentCodeById.set(s.id, p.code);
  });
  const teacherCodeById = new Map<string, string>();
  teacherRows.forEach((t) => {
    const p = dirById.get(t.profile_id);
    if (p) teacherCodeById.set(t.id, p.code);
  });

  const subjectCodeById = new Map<string, string>();
  const legacySubjects: Subject[] = subjectRows.map((s) => {
    if (s.code) idMaps.subjectIdByCode.set(s.code.toUpperCase(), s.id);
    idMaps.subjectIdByCode.set(s.id.toUpperCase(), s.id);
    subjectCodeById.set(s.id, s.code || s.id);
    const carrera = careerById.get(s.career_id);
    const grupo = s.group_id ? groupById.get(s.group_id) : null;
    return {
      clave_materia: s.code || s.id,
      catalog_code: s.code,
      subject_id: s.id,
      nombre: s.name,
      carrera: carrera?.code ?? "",
      semestre: s.semester,
      grupo: grupo?.name ?? "",
      profesor_codigo: (s.teacher_id && teacherCodeById.get(s.teacher_id)) || "",
      aula: s.classroom ?? "",
    };
  });

  // Only current, active and confirmed assignments are presented as live
  // subjects to students and teachers. Cancelled revisions remain in the DB
  // for audit/history but must not appear as current classes.
  const currentConfirmedAssignments = assignments.filter(
    (a) =>
      a.active &&
      !!a.current_revision_id &&
      revisions.some((r) => r.id === a.current_revision_id && r.assignment_id === a.id && r.status === "confirmed"),
  );
  const currentConfirmedAssignmentIds = new Set(currentConfirmedAssignments.map((a) => a.id));

  const subjects: Subject[] = schedulingReady
    ? currentConfirmedAssignments
        .filter((a) => a.current_revision_id !== null)
        .flatMap((a) => {
          const catalog = subjectRows.find((sub) => sub.id === a.subject_id);
          if (!catalog) return [];
          const base = legacySubjects.find((sub) => sub.subject_id === catalog.id)!;
          idMaps.subjectIdByCode.set(a.id.toUpperCase(), catalog.id);
          idMaps.assignmentIdByReference.set(a.id.toUpperCase(), a.id);
          return [
            {
              ...base,
              clave_materia: a.id,
              assignment_id: a.id,
              grupo: (a.group_id && groupById.get(a.group_id)?.name) || "",
              profesor_codigo: (a.teacher_id && teacherCodeById.get(a.teacher_id)) || "",
              aula: "",
              period_name: periods.find((p) => p.id === a.academic_period_id)?.name,
              legacy_unverified: a.verification === "legacy_unverified",
            },
          ];
        })
    : legacySubjects;
  // Map every visible assignment, including proposals, for authenticated mutations.
  for (const a of assignments) {
    idMaps.subjectIdByCode.set(a.id.toUpperCase(), a.subject_id);
    idMaps.assignmentIdByReference.set(a.id.toUpperCase(), a.id);
  }
  const officialRevisionIds = new Set(
    revisions.filter((r) => r.status === "confirmed").map((r) => r.id),
  );
  const schedules: Schedule[] = scheduleRows
    .map((sc) => {
      if (
        schedulingReady &&
        sc.assignment_id &&
        (
          !currentConfirmedAssignmentIds.has(sc.assignment_id) ||
          !currentConfirmedAssignments.some((a) => a.id === sc.assignment_id && a.current_revision_id === sc.revision_id) ||
          !officialRevisionIds.has(sc.revision_id || "")
        )
      ) return null;
      const code = sc.assignment_id || subjectCodeById.get(sc.subject_id);
      const revision = revisions.find((r) => r.id === sc.revision_id);
      if (!code) return null;
      return {
        id: sc.id,
        assignment_id: sc.assignment_id || undefined,
        revision_id: sc.revision_id || undefined,
        effective_from: revision?.effective_from,
        effective_to: revision?.effective_to,
        materia_clave: code,
        dia: DAY_DB_TO_UI[sc.day_of_week] ?? "lunes",
        hora_inicio: sc.start_time.slice(0, 5),
        hora_fin: sc.end_time.slice(0, 5),
        aula: sc.classroom ?? "",
      } as Schedule;
    })
    .filter((x): x is Schedule => !!x);

  const enrollments: Enrollment[] = enrollmentRows
    .filter((e) =>
      !schedulingReady || !e.assignment_id || currentConfirmedAssignmentIds.has(e.assignment_id)
    )
    .map((e) => {
      const a = studentCodeById.get(e.student_id);
      const m = e.assignment_id || subjectCodeById.get(e.subject_id);
      if (!a || !m) return null;
      return {
        alumno_codigo: a,
        materia_clave: m,
        assignment_id: e.assignment_id || undefined,
      } as Enrollment;
    })
    .filter((x): x is Enrollment => !!x);

  const attendance: AttendanceRecord[] = attendanceRows
    .map((a) => {
      const alumno = studentCodeById.get(a.student_id);
      const materia = a.assignment_id || subjectCodeById.get(a.subject_id);
      if (!alumno || !materia) return null;
      return {
        id: a.id,
        assignment_id: a.assignment_id || undefined,
        alumno_codigo: alumno,
        materia_clave: materia,
        fecha: a.attendance_date,
        estado: STATUS_DB_TO_UI[a.status] ?? "asistencia",
        registrado_por: (a.registered_by && teacherCodeById.get(a.registered_by)) || "",
      } as AttendanceRecord;
    })
    .filter((x): x is AttendanceRecord => !!x);

  replaceDb({
    schedulingReady,
    periods,
    classrooms,
    assignments,
    revisions,
    assignmentEvents,
    groupClassrooms,
    catalog: subjectRows,
    rawGroups: groupRows,
    rawTeachers: teacherRows,
    assignmentBlocks: scheduleRows,
    carreras,
    grupos,
    students,
    teachers,
    subjects,
    schedules,
    enrollments,
    attendance,
    admins: [], // los administradores no se exponen como lista en la UI
  });

  // Variables del parámetro para silenciar el linter — el contexto se puede
  // usar más adelante para filtrar el bootstrap por rol (optimización).
  void role;
  void currentCode;
}

export function clearStore() {
  resetIdMaps();
  resetDb();
}
