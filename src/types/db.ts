// Tipos de base de datos generados manualmente para el esquema definido en
// supabase/schema.sql. Mantén este archivo sincronizado si modificas el SQL.
// Puedes regenerarlo con:
//   npx supabase gen types typescript --project-id <id> --schema public > src/types/db.ts

export type Role = "admin" | "teacher" | "student" | "control_escolar";
export type AttendanceStatus = "present" | "absent" | "justified";
export type Shift = "morning" | "evening";
export type DayOfWeek = "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday";

export interface ProfileRow {
  id: string;
  code: string;
  email: string;
  password_hash: string | null;
  role: Role;
  first_name: string;
  last_name_paternal: string;
  last_name_maternal: string | null;
  active: boolean;
  auth_user_id: string | null;
  activated_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CareerRow {
  id: string;
  code: string;
  name: string;
  coordinator: string | null;
  department: string | null;
  created_at: string;
}

export interface GroupRow {
  id: string;
  name: string;
  career_id: string;
  semester: number;
  shift: Shift;
  created_at: string;
}

export interface StudentRow {
  id: string;
  profile_id: string;
  career_id: string;
  group_id: string;
  semester: number;
  shift: Shift;
  status: string;
  created_at: string;
}

/** student_contacts (RLS: admin, control_escolar, self). */
export interface StudentContactRow {
  student_id: string;
  tutor_nombre: string | null;
  tutor_parentesco: string | null;
  tutor_telefono: string | null;
  created_at: string;
  updated_at: string;
}

/** v_directory_public — vista sin email para mapeos UI. */
export interface DirectoryRow {
  id: string;
  code: string;
  role: Role;
  first_name: string;
  last_name_paternal: string;
  last_name_maternal: string | null;
  activated: boolean;
}

export interface TeacherRow {
  id: string;
  profile_id: string;
  department: string | null;
  status: string;
  created_at: string;
}

export interface SubjectRow {
  id: string;
  code: string | null;
  name: string;
  career_id: string;
  semester: number;
  teacher_id: string | null;
  group_id: string | null;
  classroom: string | null;
  created_at: string;
}

export interface ScheduleRow {
  assignment_id?: string | null;
  revision_id?: string | null;
  classroom_id?: string | null;
  id: string;
  subject_id: string;
  day_of_week: DayOfWeek;
  start_time: string;
  end_time: string;
  classroom: string | null;
  created_at: string;
}

export interface EnrollmentRow {
  assignment_id?: string | null;
  valid_from?: string | null;
  valid_to?: string | null;
  id: string;
  student_id: string;
  subject_id: string;
  created_at: string;
}

export interface AttendanceRow {
  assignment_id?: string | null;
  id: string;
  student_id: string;
  subject_id: string;
  attendance_date: string;
  check_in_time: string | null;
  status: AttendanceStatus;
  registered_by: string | null;
  created_at: string;
}

type Insertable<T> = Omit<T, "id" | "created_at" | "updated_at"> & {
  id?: string;
  created_at?: string;
  updated_at?: string;
};

export interface Database {
  public: {
    Tables: {
      profiles: { Row: ProfileRow; Insert: Insertable<ProfileRow>; Update: Partial<ProfileRow> };
      careers: { Row: CareerRow; Insert: Insertable<CareerRow>; Update: Partial<CareerRow> };
      groups: { Row: GroupRow; Insert: Insertable<GroupRow>; Update: Partial<GroupRow> };
      students: { Row: StudentRow; Insert: Insertable<StudentRow>; Update: Partial<StudentRow> };
      teachers: { Row: TeacherRow; Insert: Insertable<TeacherRow>; Update: Partial<TeacherRow> };
      subjects: { Row: SubjectRow; Insert: Insertable<SubjectRow>; Update: Partial<SubjectRow> };
      schedules: {
        Row: ScheduleRow;
        Insert: Insertable<ScheduleRow>;
        Update: Partial<ScheduleRow>;
      };
      enrollments: {
        Row: EnrollmentRow;
        Insert: Insertable<EnrollmentRow>;
        Update: Partial<EnrollmentRow>;
      };
      attendances: {
        Row: AttendanceRow;
        Insert: Insertable<AttendanceRow>;
        Update: Partial<AttendanceRow>;
      };
    };
    Enums: {
      role_enum: Role;
      attendance_status_enum: AttendanceStatus;
      shift_enum: Shift;
      day_of_week_enum: DayOfWeek;
    };
  };
}
