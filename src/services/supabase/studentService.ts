import { supabase } from "@/lib/supabase";
import type { AttendanceRow, EnrollmentRow, ScheduleRow, SubjectRow } from "@/types/db";

export const studentService = {
  async getByProfileId(profileId: string) {
    const { data, error } = await supabase()
      .from("students")
      .select("*")
      .eq("profile_id", profileId)
      .maybeSingle();
    if (error) throw error;
    return data;
  },

  async listMySubjects(studentId: string): Promise<SubjectRow[]> {
    const { data, error } = await supabase()
      .from("enrollments")
      .select("subject:subjects(*)")
      .eq("student_id", studentId);
    if (error) throw error;
    return (data ?? []).map((r: any) => r.subject as SubjectRow).filter(Boolean);
  },

  async listSchedulesForSubjects(subjectIds: string[]): Promise<ScheduleRow[]> {
    if (!subjectIds.length) return [];
    const { data, error } = await supabase()
      .from("schedules")
      .select("*")
      .in("subject_id", subjectIds);
    if (error) throw error;
    return data ?? [];
  },

  async historyForStudent(studentId: string): Promise<AttendanceRow[]> {
    const { data, error } = await supabase()
      .from("attendances")
      .select("*")
      .eq("student_id", studentId)
      .order("attendance_date", { ascending: false });
    if (error) throw error;
    return data ?? [];
  },

  async enroll(studentId: string, subjectId: string): Promise<EnrollmentRow> {
    const { data, error } = await supabase()
      .from("enrollments")
      .insert([{ student_id: studentId, subject_id: subjectId }] as any)
      .select()
      .single();
    if (error) throw error;
    return data;
  },
};
