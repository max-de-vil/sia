import { displaySubjectCode } from "@/services/assignmentService";
import { Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { useDbVersion, db } from "@/lib/dataStore";
import { listMySubjects, studentsInSubject } from "@/services/teacherService";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowRight, AlertTriangle, Clock3, MapPin, Users } from "lucide-react";

const dayOrder = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const dayShort: Record<string, string> = {
  lunes: "Lun",
  martes: "Mar",
  miércoles: "Mié",
  jueves: "Jue",
  viernes: "Vie",
  sábado: "Sáb",
};

export default function Clases() {
  const { user } = useAuth();
  useDbVersion();
  if (!user) return null;
  const subjects = listMySubjects(user.code);

  return (
    <div className="teacher-subjects-page">
      <div className="teacher-page-intro">
        <div>
          <p className="teacher-eyebrow">Actividad académica</p>
          <h2 className="teacher-glow-title">Mis materias</h2>
          <p>Consulta los grupos y accede al pase de lista de cada clase.</p>
        </div>
        <span>
          {subjects.length} {subjects.length === 1 ? "materia" : "materias"}
        </span>
      </div>
      {subjects.length === 0 ? (
        <Card className="teacher-section teacher-empty-state">
          <Users />
          <p>No tienes materias asignadas.</p>
        </Card>
      ) : (
        <div className="teacher-subject-catalog">
          {subjects.map((subject) => {
            const schedules = db()
              .schedules.filter((schedule) => schedule.materia_clave === subject.clave_materia)
              .sort(
                (a, b) =>
                  dayOrder.indexOf(a.dia) - dayOrder.indexOf(b.dia) ||
                  a.hora_inicio.localeCompare(b.hora_inicio),
              );
            const students = studentsInSubject(subject.clave_materia);
            const records = db().attendance.filter(
              (record) => record.materia_clave === subject.clave_materia,
            );
            const dates = new Set(records.map((record) => record.fecha)).size;
            const risk = students.filter((student) => {
              const attended = records.filter(
                (record) => record.alumno_codigo === student.codigo && record.estado !== "falta",
              ).length;
              return dates > 0 && Math.round((attended / dates) * 100) < 80;
            }).length;
            return (
              <Card className="teacher-subject-card" key={subject.clave_materia}>
                <div className="teacher-subject-card-top">
                  <div>
                    <span className="teacher-subject-code">{displaySubjectCode(subject)}</span>
                    <h3>{subject.nombre}</h3>
                  </div>
                  <span className="teacher-subject-grade">
                    {subject.semestre}° · Grupo {subject.grupo}
                  </span>
                </div>
                <div className="teacher-subject-details">
                  <div>
                    <MapPin />
                    <span>
                      Aula{" "}
                      <strong>
                        {[...new Set(schedules.map((s) => s.aula).filter(Boolean))].join(", ") ||
                          "Sin verificar"}
                      </strong>
                    </span>
                  </div>
                  <div>
                    <Users />
                    <span>
                      <strong>{students.length}</strong> alumnos
                    </span>
                  </div>
                  <div className={risk ? "has-risk" : ""}>
                    <AlertTriangle />
                    <span>
                      <strong>{risk}</strong> en riesgo
                    </span>
                  </div>
                </div>
                <div className="teacher-subject-schedule">
                  <span>
                    <Clock3 /> Horario
                  </span>
                  {schedules.length === 0 ? (
                    <small>Sin horario asignado</small>
                  ) : (
                    schedules.map((schedule) => (
                      <small key={schedule.dia + schedule.hora_inicio}>
                        {dayShort[schedule.dia]} · {schedule.hora_inicio}–{schedule.hora_fin}
                      </small>
                    ))
                  )}
                </div>
                <Link
                  to={`/profesor/clase/${subject.clave_materia}`}
                  className="teacher-subject-view"
                >
                  <Button className="teacher-primary-action">
                    Ver <ArrowRight />
                  </Button>
                </Link>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
