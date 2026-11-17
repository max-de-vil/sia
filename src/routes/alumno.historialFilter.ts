import type { AttendanceRecord } from "@/types";

export function filterSubjectHistory(records: AttendanceRecord[], subjectCode: string | null) {
  return subjectCode === null
    ? records
    : records.filter((record) => record.materia_clave === subjectCode);
}
