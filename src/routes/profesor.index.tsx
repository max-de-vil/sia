import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Clock3,
  Code2,
  Cpu,
  Layers3,
  Sigma,
  Users,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { listMySubjects, statsForTeacher } from "@/services/teacherService";
import { todayDayKey } from "@/utils/dateFmt";
import { db, useDbVersion } from "@/lib/dataStore";
import { firstName } from "@/utils/name";
import { Card } from "@/components/ui/card";

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Buenos días";
  if (hour < 19) return "Buenas tardes";
  return "Buenas noches";
}

function dateLabel() {
  return new Intl.DateTimeFormat("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
}

const subjectIcons = [Cpu, Sigma, Code2, Layers3];

export default function ProfesorHome() {
  const { user } = useAuth();
  useDbVersion();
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

  const enrolledCodes = new Set(
    subjects.flatMap((subject) =>
      db().enrollments
        .filter((enrollment) => enrollment.materia_clave === subject.clave_materia)
        .map((enrollment) => enrollment.alumno_codigo),
    ),
  );
  const totalStudents = enrolledCodes.size;
  const riskCount = stats.reduce((total, item) => total + item.riskCount, 0);

  const metrics = [
    { label: "Materias asignadas", value: subjects.length, icon: BookOpen, tone: "violet" },
    { label: "Alumnos inscritos", value: totalStudents, icon: Users, tone: "cyan" },
    { label: "Clases de hoy", value: todaysClasses.length, icon: CalendarDays, tone: "green" },
    { label: "Alumnos en riesgo", value: riskCount, icon: AlertTriangle, tone: "amber" },
  ];

  return (
    <div className="teacher-dashboard">
      <motion.section
        className="teacher-hero"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32 }}
      >
        <div>
          <p className="teacher-eyebrow">Panel docente</p>
          <h2>{greeting()}{firstName(user.name) ? `, ${firstName(user.name)}` : ""}.</h2>
          <p className="teacher-subtitle">Resumen de tu actividad académica.</p>
          <p className="teacher-date">{dateLabel()}</p>
        </div>
        <Link to="/profesor/calendario" className="teacher-hero-action" aria-label="Abrir calendario">
          <CalendarDays />
          <span>Ver calendario</span>
          <ArrowUpRight />
        </Link>
      </motion.section>

      <section className="teacher-metrics" aria-label="Indicadores principales">
        {metrics.map(({ label, value, icon: Icon, tone }) => (
          <Card key={label} className={`teacher-metric teacher-metric--${tone}`}>
            <span className="teacher-metric-icon"><Icon /></span>
            <div className="teacher-metric-copy">
              <p>{label}</p>
              <strong>{value}</strong>
            </div>
          </Card>
        ))}
      </section>

      <section className="teacher-content-grid">
        <Card className="teacher-section teacher-subjects-panel">
          <div className="teacher-section-heading">
            <div>
              <span className="teacher-section-icon"><BookOpen /></span>
              <div>
                <h3>Mis materias</h3>
                <p>Grupos asignados en el periodo.</p>
              </div>
            </div>
            <Link to="/profesor/clases" className="teacher-section-link">
              Ver todas <ArrowRight />
            </Link>
          </div>

          {stats.length === 0 ? (
            <div className="teacher-empty-state">
              <BookOpen />
              <p>Aún no tienes materias asignadas.</p>
            </div>
          ) : (
            <ul className="teacher-subject-list">
              {stats.map(({ subject, totalStudents: count }, index) => {
                const SubjectIcon = subjectIcons[index % subjectIcons.length];
                return (
                  <li key={subject.clave_materia}>
                    <Link to={`/profesor/clase/${subject.clave_materia}`} className="teacher-subject-row">
                      <span className={`teacher-subject-icon teacher-subject-icon--${index % 4}`}>
                        <SubjectIcon />
                      </span>
                      <span className="teacher-subject-name">
                        <strong>{subject.nombre}</strong>
                        <small>{subject.clave_materia} · Grupo {subject.grupo}</small>
                      </span>
                      <span className="teacher-subject-count"><Users /> {count} alumnos</span>
                      <ArrowRight className="teacher-row-arrow" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="teacher-section teacher-agenda-panel">
          <div className="teacher-section-heading">
            <div>
              <span className="teacher-section-icon"><CalendarDays /></span>
              <div>
                <h3>Agenda de hoy</h3>
                <p>Clases programadas para este día.</p>
              </div>
            </div>
            <span className="teacher-agenda-count">{todaysClasses.length}</span>
          </div>

          {todaysClasses.length === 0 ? (
            <div className="teacher-empty-state">
              <CalendarDays />
              <p>No tienes clases programadas hoy.</p>
            </div>
          ) : (
            <ul className="teacher-agenda-list">
              {todaysClasses.map(({ subject, schedule }) => (
                <li key={subject.clave_materia + schedule.hora_inicio}>
                  <div className="teacher-agenda-time">
                    <strong>{schedule.hora_inicio}</strong>
                    <span>{schedule.hora_fin}</span>
                  </div>
                  <div className="teacher-agenda-divider" />
                  <div className="teacher-agenda-info">
                    <strong>{subject.nombre}</strong>
                    <span>Grupo {subject.grupo} · Aula {schedule.aula}</span>
                  </div>
                  <Link
                    to={`/profesor/clase/${subject.clave_materia}`}
                    className="teacher-agenda-action"
                    aria-label={`Tomar asistencia de ${subject.nombre}`}
                  >
                    <ArrowRight />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link to="/profesor/calendario" className="teacher-agenda-footer">
            Abrir calendario completo <ArrowUpRight />
          </Link>
        </Card>
      </section>
    </div>
  );
}
