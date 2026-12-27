import { revisionApplies } from "@/utils/scheduleRules";
import { displaySubjectCode } from "@/services/assignmentService";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Calendar, GraduationCap, IdCard, TrendingUp } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { globalPercent, statsForStudent } from "@/services/studentService";
import { standingFor } from "@/utils/attendanceRules";
import { weekDates, todayDayKey } from "@/utils/dateFmt";
import { firstName } from "@/utils/name";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

export default function AlumnoHome() {
  const { user } = useAuth();
  if (!user) return null;
  const stats = statsForStudent(user.code);
  const global = globalPercent(user.code);
  const standing = standingFor(global);
  const today = todayDayKey();
  const todayClasses = stats.flatMap((s) =>
    s.schedule
      .filter(
        (sc) =>
          sc.dia === today &&
          revisionApplies(
            sc.effective_from,
            sc.effective_to,
            new Date().toISOString().slice(0, 10),
          ),
      )
      .map((sc) => ({ s, sc })),
  );

  return (
    <div className="teacher-dashboard teacher-home-v2">\n      <motion.section className="teacher-hero" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>\n        <div><h2 className="teacher-glow-title">¡Hola, {firstName(user.name) || "alumno"}! 👋</h2></div>\n      </motion.section>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard icon={TrendingUp} label="Asistencia global" value={`${global}%`} accent />
        <KpiCard icon={GraduationCap} label="Materias inscritas" value={stats.length.toString()} />
        <KpiCard icon={Calendar} label="Clases de hoy" value={todayClasses.length.toString()} />
        <KpiCard
          icon={IdCard}
          label="Estado académico"
          value={standing.label.replace("Derecho a ", "")}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Asistencia por materia */}
        <Card className="lg:col-span-2 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-semibold">Asistencia por materia</h3>
            <Link
              to="/alumno/materias"
              className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
            >
              Ver todas <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <ul className="space-y-4">
            {stats.map(({ subject, percent, asistencias, total }) => {
              const st = standingFor(percent);
              return (
                <li key={subject.clave_materia}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <div>
                      <span className="font-medium">{subject.nombre}</span>{" "}
                      <span className="text-muted-foreground">· {displaySubjectCode(subject)}</span>
                    </div>
                    <span className={`font-semibold ${st.color}`}>{percent}%</span>
                  </div>
                  <Progress value={percent} className="h-2" />
                  <p className="mt-1 text-xs text-muted-foreground">
                    {asistencias} asistencias de {total} sesiones
                  </p>
                </li>
              );
            })}
            {stats.length === 0 && <EmptyState text="Aún no tienes materias inscritas." />}
          </ul>
        </Card>

        {/* Próximas clases */}
        <Card className="p-6">
          <h3 className="mb-4 text-lg font-semibold">Clases de hoy</h3>
          {todayClasses.length === 0 ? (
            <EmptyState text="No tienes clases hoy." />
          ) : (
            <ul className="space-y-3">
              {todayClasses
                .sort((a, b) => a.sc.hora_inicio.localeCompare(b.sc.hora_inicio))
                .map(({ s, sc }) => (
                  <li
                    key={s.subject.clave_materia + sc.hora_inicio}
                    className="rounded-xl border border-border p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold">{s.subject.nombre}</span>
                      <span className="text-xs text-muted-foreground">
                        {sc.hora_inicio}–{sc.hora_fin}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">Aula {sc.aula}</p>
                  </li>
                ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Reglas */}
      <Card className="p-6">
        <h3 className="text-lg font-semibold">Reglas de asistencia</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          La asistencia determina el derecho a presentarse a evaluaciones.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <RuleCard color="success" label="≥ 80%" sub="Derecho a ordinario" />
          <RuleCard color="warning" label="65% – 79%" sub="Derecho a extraordinario" />
          <RuleCard color="danger" label="< 65%" sub="Sin derecho" />
        </div>
      </Card>

      {/* Semana */}
      <Card className="p-6">
        <h3 className="mb-4 text-lg font-semibold">Esta semana</h3>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-6">
          {weekDates().map((d) => {
            const count = stats.flatMap((s) => s.schedule.filter((sc) => sc.dia === d.key)).length;
            return (
              <div key={d.key} className="rounded-xl border border-border p-3 text-center">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">{d.label}</p>
                <p className="mt-2 text-2xl font-bold">{count}</p>
                <p className="text-[11px] text-muted-foreground">clases</p>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

function KpiCard({
  icon: Icon,
  label,
  value,
  accent,
}: {
  icon: import("lucide-react").LucideIcon;
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <Card
      className={`p-5 ${accent ? "border-gold/40 bg-gradient-to-br from-gold/5 to-transparent" : ""}`}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </span>
        <Icon className={`h-4 w-4 ${accent ? "text-gold" : "text-muted-foreground"}`} />
      </div>
      <p className="mt-3 text-3xl font-bold tracking-tight">{value}</p>
    </Card>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
      {text}
    </p>
  );
}

function RuleCard({
  color,
  label,
  sub,
}: {
  color: "success" | "warning" | "danger";
  label: string;
  sub: string;
}) {
  const map = {
    success:
      "border-[color:var(--success)]/40 bg-[color:var(--success)]/10 text-[color:var(--success)]",
    warning:
      "border-[color:var(--warning)]/40 bg-[color:var(--warning)]/10 text-[color:var(--warning)]",
    danger:
      "border-[color:var(--danger)]/40 bg-[color:var(--danger)]/10 text-[color:var(--danger)]",
  };
  return (
    <div className={`rounded-xl border p-4 ${map[color]}`}>
      <p className="text-xl font-bold">{label}</p>
      <p className="text-xs opacity-80">{sub}</p>
    </div>
  );
}
