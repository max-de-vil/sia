import { revisionApplies } from "@/utils/scheduleRules";
import { displaySubjectCode } from "@/services/assignmentService";
import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { AlertTriangle, ArrowRight, CalendarDays, Clock3, Users } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { listMySubjects, studentsInSubject } from "@/services/teacherService";
import { todayDayKey } from "@/utils/dateFmt";
import { db, useDbVersion } from "@/lib/dataStore";
import { firstName } from "@/utils/name";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { pct } from "@/utils/attendanceRules";

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Buenos días" : hour < 19 ? "Buenas tardes" : "Buenas noches";
}
function dateLabel() {
  return new Intl.DateTimeFormat("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
}

export default function ProfesorHome() {
  const { user } = useAuth();
  useDbVersion();
  const [riskSubject, setRiskSubject] = useState("all");
  if (!user) return null;

  const subjects = listMySubjects(user.code);
  const today = todayDayKey();
  const todaysClasses = subjects
    .flatMap((subject) =>
      db()
        .schedules.filter(
          (schedule) =>
            schedule.materia_clave === subject.clave_materia &&
            schedule.dia === today &&
            revisionApplies(
              schedule.effective_from,
              schedule.effective_to,
              new Date().toISOString().slice(0, 10),
            ),
        )
        .map((schedule) => ({ subject, schedule })),
    )
    .sort((a, b) => a.schedule.hora_inicio.localeCompare(b.schedule.hora_inicio));

  const selectedRiskSubjects =
    riskSubject === "all"
      ? subjects
      : subjects.filter((subject) => subject.clave_materia === riskSubject);
  const riskRows = selectedRiskSubjects
    .flatMap((subject) => {
      const records = db().attendance.filter(
        (record) => record.materia_clave === subject.clave_materia,
      );
      const sessions = new Set(records.map((record) => record.fecha)).size;
      return studentsInSubject(subject.clave_materia)
        .map((student) => {
          const studentRecords = records.filter(
            (record) => record.alumno_codigo === student.codigo,
          );
          const attended = studentRecords.filter((record) => record.estado !== "falta").length;
          const percent = pct(attended, sessions);
          return { subject, student, percent, sessions, attended };
        })
        .filter((row) => row.sessions > 0 && row.percent < 80);
    })
    .sort((a, b) => a.percent - b.percent);

  const riskTotal = subjects.reduce((total, subject) => {
    const records = db().attendance.filter(
      (record) => record.materia_clave === subject.clave_materia,
    );
    const sessions = new Set(records.map((record) => record.fecha)).size;
    return (
      total +
      studentsInSubject(subject.clave_materia).filter((student) => {
        const attended = records.filter(
          (record) => record.alumno_codigo === student.codigo && record.estado !== "falta",
        ).length;
        return sessions > 0 && pct(attended, sessions) < 80;
      }).length
    );
  }, 0);

  return (
    <div className="teacher-dashboard teacher-home-v2">
      <motion.section
        className="teacher-hero"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div>
          <h2 className="teacher-glow-title">
            ¡{greeting()}
            {firstName(user.name) ? `, ${firstName(user.name)}` : ""}!
          </h2>
          <p className="teacher-subtitle">{dateLabel()}</p>
        </div>
      </motion.section>

      <section className="teacher-home-agenda">
        <div className="teacher-section-heading">
          <div>
            <span className="teacher-section-icon">
              <CalendarDays />
            </span>
            <div>
              <h3>Clases de hoy</h3>
              <p>Tu horario para este día.</p>
            </div>
          </div>
          <Link to="/profesor/calendario" className="teacher-section-link">
            Ver Horario <ArrowRight />
          </Link>
        </div>
        {todaysClasses.length === 0 ? (
          <Card className="teacher-section teacher-empty-state">
            <CalendarDays />
            <p>No tienes clases programadas hoy.</p>
          </Card>
        ) : (
          <div className="teacher-today-list">
            {todaysClasses.map(({ subject, schedule }) => (
              <Card
                key={subject.clave_materia + schedule.hora_inicio}
                className="teacher-today-card"
              >
                <div className="teacher-today-time">
                  <strong>{schedule.hora_inicio}</strong>
                  <span>{schedule.hora_fin}</span>
                </div>
                <div className="teacher-today-main">
                  <strong>{subject.nombre}</strong>
                  <span>
                    {displaySubjectCode(subject)} · Grupo {subject.grupo} · Aula {schedule.aula}
                  </span>
                </div>
                <Link to={`/profesor/clase/${subject.clave_materia}`}>
                  <Button className="teacher-primary-action">
                    Pasar lista <ArrowRight />
                  </Button>
                </Link>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section className="teacher-risk-banner">
        <div className="teacher-risk-banner-icon">
          <AlertTriangle />
        </div>
        <div className="teacher-risk-banner-main">
          <div className="teacher-risk-banner-heading">
            <div>
              <h3>Alumnos en riesgo</h3>
              <p>Alumnos con asistencia inferior al 80%.</p>
            </div>
            <strong>{riskTotal}</strong>
          </div>
          <div className="teacher-risk-controls">
            <label htmlFor="risk-subject-filter">Filtrar por materia</label>
            <select
              id="risk-subject-filter"
              value={riskSubject}
              onChange={(event) => setRiskSubject(event.target.value)}
            >
              <option value="all">Todas las materias</option>
              {subjects.map((subject) => (
                <option key={subject.clave_materia} value={subject.clave_materia}>
                  {subject.nombre} · Grupo {subject.grupo} · {subject.period_name || "Legado"}
                </option>
              ))}
            </select>
          </div>
          {riskRows.length === 0 ? (
            <p className="teacher-risk-empty">No hay alumnos en riesgo en esta selección.</p>
          ) : (
            <div className="teacher-risk-list">
              {riskRows.map(({ subject, student, percent }) => (
                <div className="teacher-risk-row" key={subject.clave_materia + student.codigo}>
                  <div>
                    <strong>
                      {student.nombre} {student.apellido_paterno}
                    </strong>
                    <small>
                      {subject.nombre} · {student.codigo}
                    </small>
                  </div>
                  <span>{percent}%</span>
                  <Link
                    to={`/profesor/clase/${subject.clave_materia}`}
                    aria-label={`Ver materia ${subject.nombre}`}
                  >
                    <ArrowRight />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
