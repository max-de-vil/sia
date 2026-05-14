const DAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

export function dayName(date: Date): string {
  return DAYS[date.getDay()];
}

export function fmtDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("es-MX", { day: "2-digit", month: "short", year: "numeric" });
}

export function fmtDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("es-MX", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function todayDayKey(): string {
  return DAYS[new Date().getDay()];
}

export function startOfWeek(d = new Date()): Date {
  const day = d.getDay(); // 0 sun
  const diff = (day === 0 ? -6 : 1) - day;
  const r = new Date(d);
  r.setDate(d.getDate() + diff);
  r.setHours(0, 0, 0, 0);
  return r;
}

export function weekDates(): { key: string; label: string; date: Date }[] {
  const start = startOfWeek();
  return ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado"].map((k, i) => {
    const date = new Date(start);
    date.setDate(start.getDate() + i);
    return {
      key: k,
      label: date.toLocaleDateString("es-MX", { weekday: "short", day: "numeric" }),
      date,
    };
  });
}
