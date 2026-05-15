import { supabase } from "@/lib/supabase";
import type { AttendanceRow, AttendanceStatus, StudentRow, SubjectRow } from "@/types/db";

export const teacherService = {
  async getByProfileId(profileId: string) {
    const { data, error } = await supabase()
      .from("teachers")
      .select("*")
      .eq("profile_id", profileId)
      .maybeSingle();
    if (error) throw error;
    return data;
  },

  async listMySubjects(teacherId: string): Promise<SubjectRow[]> {
    const { data, error } = await supabase()
      .from("subjects")
      .select("*")
      .eq("teacher_id", teacherId);
    if (error) throw error;
    return data ?? [];
  },

  async studentsInSubject(subjectId: string): Promise<StudentRow[]> {
    const { data, error } = await supabase()
      .from("enrollments")
      .select("student:students(*)")
      .eq("subject_id", subjectId);
    if (error) throw error;
    return (data ?? []).map((r: any) => r.student as StudentRow).filter(Boolean);
  },

  async isEnrolled(studentId: string, subjectId: string): Promise<boolean> {
    const { count, error } = await supabase()
      .from("enrollments")
      .select("id", { count: "exact", head: true })
      .eq("student_id", studentId)
      .eq("subject_id", subjectId);
    if (error) throw error;
    return (count ?? 0) > 0;
  },

  async findStudentByCode(code: string): Promise<StudentRow | null> {
    const { data: profile, error: pe } = await supabase()
      .from("profiles")
      .select("id")
      .eq("code", code)
      .maybeSingle();
    if (pe) throw pe;
    if (!profile) return null;
    const { data, error } = await supabase()
      .from("students")
      .select("*")
      .eq("profile_id", profile.id)
      .maybeSingle();
    if (error) throw error;
    return data;
  },

  async recordAttendance(params: {
    studentId: string;
    subjectId: string;
    date: string; // YYYY-MM-DD
    status: AttendanceStatus;
    teacherId: string | null;
  }): Promise<{ created: boolean; record: AttendanceRow }> {
    const { studentId, subjectId, date, status, teacherId } = params;
    const sb = supabase();
    const { data: existing, error: ee } = await sb
      .from("attendances")
      .select("*")
      .eq("student_id", studentId)
      .eq("subject_id", subjectId)
      .eq("attendance_date", date)
      .maybeSingle();
    if (ee) throw ee;
    if (existing) {
      const { data, error } = await sb
        .from("attendances")
        .update({ status, registered_by: teacherId, check_in_time: new Date().toISOString() } as any)
        .eq("id", existing.id)
        .select()
        .single();
      if (error) throw error;
      return { created: false, record: data as AttendanceRow };
    }
    const { data, error } = await sb
      .from("attendances")
      .insert([
        {
          student_id: studentId,
          subject_id: subjectId,
          attendance_date: date,
          check_in_time: new Date().toISOString(),
          status,
          registered_by: teacherId,
        },
      ] as any)
      .select()
      .single();
    if (error) throw error;
    return { created: true, record: data as AttendanceRow };
  },

  async attendanceForSubject(subjectId: string, date?: string): Promise<AttendanceRow[]> {
    let q = supabase().from("attendances").select("*").eq("subject_id", subjectId);
    if (date) q = q.eq("attendance_date", date);
    const { data, error } = await q;
    if (error) throw error;
    return data ?? [];
  },
};
