import type { AttendanceRecord, AttendanceStatus, Student } from "@/types";

export function orderedRoster(students: Student[]) {
  const collator = new Intl.Collator("es", { sensitivity: "base", numeric: true });
  return [...students].sort((a, b) => {
    const name = (s: Student) => `${s.apellido_paterno} ${s.apellido_materno} ${s.nombre}`;
    return collator.compare(name(a), name(b)) || collator.compare(a.codigo, b.codigo);
  });
}

export function dailyStatuses(records: AttendanceRecord[], subject: string, date: string) {
  return new Map(
    records
      .filter((r) => r.materia_clave === subject && r.fecha === date)
      .map((r) => [r.alumno_codigo, r.estado] as const),
  );
}

export function attendanceSummary(students: Student[], statuses: Map<string, AttendanceStatus>) {
  const result = { pending: 0, present: 0, absent: 0, justified: 0 };
  for (const student of students) {
    const status = statuses.get(student.codigo);
    if (status === "asistencia") result.present++;
    else if (status === "falta") result.absent++;
    else if (status === "justificada") result.justified++;
    else result.pending++;
  }
  return result;
}

type WriteParams = Omit<AttendanceRecord, "id">;

// A synchronous lock covers even two clicks before React renders disabled controls.
export function createSelectionWriter<T>(persist: (params: WriteParams) => Promise<T>) {
  let busy = false;
  return async (params: WriteParams): Promise<{ saved: true; result: T } | { saved: false }> => {
    if (busy) return { saved: false };
    busy = true;
    try {
      return { saved: true, result: await persist(params) };
    } finally {
      busy = false;
    }
  };
}
