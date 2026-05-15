import { supabase } from "@/lib/supabase";
import type {
  CareerRow,
  GroupRow,
  ScheduleRow,
  StudentRow,
  SubjectRow,
  TeacherRow,
} from "@/types/db";

export const adminService = {
  async listCareers(): Promise<CareerRow[]> {
    const { data, error } = await supabase().from("careers").select("*").order("code");
    if (error) throw error;
    return (data ?? []) as CareerRow[];
  },
  async listGroups(): Promise<GroupRow[]> {
    const { data, error } = await supabase().from("groups").select("*").order("name");
    if (error) throw error;
    return (data ?? []) as GroupRow[];
  },
  async listSubjects(): Promise<SubjectRow[]> {
    const { data, error } = await supabase().from("subjects").select("*").order("code");
    if (error) throw error;
    return (data ?? []) as SubjectRow[];
  },
  async listSchedules(): Promise<ScheduleRow[]> {
    const { data, error } = await supabase().from("schedules").select("*");
    if (error) throw error;
    return (data ?? []) as ScheduleRow[];
  },
  async listStudents(): Promise<StudentRow[]> {
    const { data, error } = await supabase().from("students").select("*");
    if (error) throw error;
    return (data ?? []) as StudentRow[];
  },
  async listTeachers(): Promise<TeacherRow[]> {
    const { data, error } = await supabase().from("teachers").select("*");
    if (error) throw error;
    return (data ?? []) as TeacherRow[];
  },

  async stats() {
    const sb = supabase();
    const tables = ["students", "teachers", "subjects", "careers", "groups", "attendances"] as const;
    const counts = await Promise.all(
      tables.map((t) => sb.from(t).select("id", { count: "exact", head: true })),
    );
    return {
      students: counts[0].count ?? 0,
      teachers: counts[1].count ?? 0,
      subjects: counts[2].count ?? 0,
      careers: counts[3].count ?? 0,
      groups: counts[4].count ?? 0,
      attendanceCount: counts[5].count ?? 0,
    };
  },

  async insertMany(table: string, rows: Record<string, unknown>[]) {
    if (!rows.length) return { inserted: 0 };
    const { error } = await supabase().from(table).insert(rows as any);
    if (error) throw error;
    return { inserted: rows.length };
  },

  async deleteRow(table: string, id: string) {
    const { error } = await supabase().from(table).delete().eq("id", id);
    if (error) throw error;
  },
};
