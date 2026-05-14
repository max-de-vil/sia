export type AttendanceStanding = "ordinario" | "extraordinario" | "sin_derecho";

export interface StandingInfo {
  key: AttendanceStanding;
  label: string;
  color: string; // tailwind text class
  bg: string;
  ring: string;
  description: string;
}

export function standingFor(percent: number): StandingInfo {
  if (percent >= 80) {
    return {
      key: "ordinario",
      label: "Derecho a ordinario",
      color: "text-[color:var(--success)]",
      bg: "bg-[color:var(--success)]/15",
      ring: "ring-[color:var(--success)]/40",
      description: "Asistencia ≥ 80%",
    };
  }
  if (percent >= 65) {
    return {
      key: "extraordinario",
      label: "Derecho a extraordinario",
      color: "text-[color:var(--warning)]",
      bg: "bg-[color:var(--warning)]/15",
      ring: "ring-[color:var(--warning)]/40",
      description: "Asistencia 65% – 79%",
    };
  }
  return {
    key: "sin_derecho",
    label: "Sin derecho",
    color: "text-[color:var(--danger)]",
    bg: "bg-[color:var(--danger)]/15",
    ring: "ring-[color:var(--danger)]/40",
    description: "Asistencia < 65%",
  };
}

export function pct(asistencias: number, total: number): number {
  if (total === 0) return 0;
  return Math.round((asistencias / total) * 100);
}
