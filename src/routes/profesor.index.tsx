import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Clock3,
  Users,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { listMySubjects, statsForTeacher } from "@/services/teacherService";
import { todayDayKey } from "@/utils/dateFmt";
import { db } from "@/lib/dataStore";
import { firstName } from "@/utils/name";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Buenos días";
  if (hour < 19) return "Buenas tardes";
  return "Buenas noches";
}

function todayLabel() {
  return new Intl.DateTimeFormat("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
}

export default function ProfesorHome() {
  const { user } = useAuth();
  if (!user) return null;

  const subjects = listMySubjects(user.code);
  const stats = statsForTeacher(user.code);
  const schedules = db().schedules;
  const today = todayDayKey();

  const todaysClasses = subjects
    .flatMap((subject) =>
      schedules
        .filter((schedule) => schedule.materia_clave === subject.clave_materia && schedule.dia === today)
        .map((schedule) => ({ subject, schedule })),
    )
    .sort((a, b) => a.schedule.hora_inicio.localeCompare(b.schedule.hora_inicio));

  const totalStudents = new Set(
    subjects.flatMap((subject) =>
      db().enrollments
        .filter((enrollment) => enrollment.materia_clave === subject.clave_materia)
        .map((enrollment) => enrollment.alumno_codigo),
    ),
  ).size;
  const riskCount = stats.reduce((total, item) => total + item.riskCount, 0);

  return (
    <div className="teacher-home space-y-7">
      <motion.section
        className="teacher-welcome"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
      >
        <div>
          <p className="teacher-eyebrow">Panel docente</p>
          <h2>{greeting()}{firstName(user.name) ? `, ${firstName(user.name)}` : ""}.</h2>
          <p className="teacher-date">{todayLabel()}</p>
        </div>
        <div className="teacher-welcome-mark" aria-hidden="true">
          <CalendarDays />
        </div>
      </motion.section>

      <section aria-label="Resumen de actividad" className="teacher-summary-grid">
        <SummaryCard icon={BookOpen} label="Materias asignadas" value={subjects.length} />
        <SummaryCard icon={Users} label="Alumnos inscritos" value={totalStudents} />
        <SummaryCard icon={Clock3} label="Clases de hoy" value={todaysClasses.length} />
        <SummaryCard icon={Users} label="Alumnos en riesgo" value={riskCount} />
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(18rem,1fr)]">
        <Card className="teacher-panel p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold">Agenda de hoy</h3>
              <p className="mt-1 text-sm text-muted-foreground">Tus clases programadas para este día.</p>
            </div>
            <Link to="/profesor/calendario" className="teacher-text-link">
              Ver calendario <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {todaysClasses.length === 0 ? (
            <div className="teacher-empty">
              <CalendarDays className="h-6 w-6" />
              <p>No tienes clases programadas para hoy.</p>
            </div>
          ) : (
            <ul className="teacher-class-list">
              {todaysClasses.map(({ subject, schedule }) => (
                <li key={subject.clave_materia + schedule.hora_inicio}>
                  <div className="teacher-class-time">
                    <span>{schedule.hora_inicio}</span>
                    <span>{schedule.hora_fin}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{subject.nombre}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Grupo {subject.grupo} <span aria-hidden="true">·</span> Aula {schedule.aula}
                    </p>
                  </div>
                  <Link to={`/profesor/clase/${subject.clave_materia}`} aria-label={`Tomar asistencia de ${subject.nombre}`}>
                    <Button size="sm" variant="outline" className="teacher-action">
                      Asistencia <ArrowRight className="ml-1 h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="teacher-panel p-5 sm:p-6">
          <div className="mb-5">
            <h3 className="text-lg font-semibold">Mis materias</h3>
            <p className="mt-1 text-sm text-muted-foreground">Resumen de tus grupos asignados.</p>
          </div>
          {stats.length === 0 ? (
            <div className="teacher-empty">
              <BookOpen className="h-6 w-6" />
              <p>Aún no tienes materias asignadas.</p>
            </div>
          ) : (
            <ul className="teacher-subject-list">
              {stats.map(({ subject, totalStudents: count, avgPercent }) => (
                <li key={subject.clave_materia}>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{subject.nombre}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{subject.grupo} · {count} alumnos</p>
                  </div>
                  <span className="teacher-subject-code">{subject.clave_materia}</span>
                </li>
              ))}
            </ul>
          )}
          <Link to="/profesor/clases" className="teacher-all-link">
            Consultar todas mis clases <ArrowRight className="h-4 w-4" />
          </Link>
        </Card>
      </section>
    </div>
  );
}

function SummaryCard({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof BookOpen;
  label: string;
  value: number;
}) {
  return (
    <Card className="teacher-metric p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <span className="teacher-metric-icon"><Icon className="h-5 w-5" /></span>
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
        </div>
      </div>
    </Card>
  );
}
