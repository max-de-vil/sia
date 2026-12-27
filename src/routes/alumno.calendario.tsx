import { useScheduleSync } from "@/hooks/useScheduleSync";
import { useDbVersion } from "@/lib/dataStore";
import { revisionApplies } from "@/utils/scheduleRules";

import { useAuth } from "@/context/AuthContext";
import { statsForStudent } from "@/services/studentService";
import { weekDates } from "@/utils/dateFmt";
import { Card } from "@/components/ui/card";

export default function CalendarioPage() {
  const { user } = useAuth();
  useDbVersion();
  useScheduleSync();
  if (!user) return null;
  const stats = statsForStudent(user.code);
  const days = weekDates();

  // Build day -> classes
  const grid = days.map((d) => {
    const classes = stats
      .flatMap((s) =>
        s.schedule
          .filter(
            (sc) =>
              sc.dia === d.key &&
              revisionApplies(
                sc.effective_from,
                sc.effective_to,
                d.date.toISOString().slice(0, 10),
              ),
          )
          .map((sc) => ({ s, sc })),
      )
      .sort((a, b) => a.sc.hora_inicio.localeCompare(b.sc.hora_inicio));
    return { ...d, classes };
  });

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Tus clases programadas esta semana.</p>

      <div className="grid gap-3 lg:grid-cols-6 md:grid-cols-3 sm:grid-cols-2">
        {grid.map((d) => (
          <Card key={d.key} className="p-4">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">{d.label}</p>
            <div className="mt-3 space-y-2">
              {d.classes.length === 0 && (
                <p className="text-xs text-muted-foreground">Sin clases</p>
              )}
              {d.classes.map(({ s, sc }) => (
                <div
                  key={s.subject.clave_materia + sc.hora_inicio}
                  className="rounded-lg border border-border bg-card p-2"
                >
                  <p className="text-xs font-semibold leading-tight">{s.subject.nombre}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {sc.hora_inicio}–{sc.hora_fin} · {sc.aula}
                  </p>
                  <p className="mt-1 text-[11px]">
                    <span className="text-muted-foreground">Asist:</span> {s.percent}%
                  </p>
                </div>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
