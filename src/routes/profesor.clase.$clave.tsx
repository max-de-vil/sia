import { resolveSubjectReference, displaySubjectCode } from "@/services/assignmentService";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, Check, Minus, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { db, useDbVersion } from "@/lib/dataStore";
import { recordAttendance, studentsInSubject } from "@/services/teacherService";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { InteractiveAttendance } from "@/components/attendance/InteractiveAttendance";
import type { AttendanceStatus } from "@/types";

export default function ClasePage() {
  const { clave: requestedClave = "" } = useParams<{ clave: string }>();
  const { user, bootstrapping } = useAuth();
  const now = new Date();
  const today = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
  useDbVersion();
  const subject = resolveSubjectReference(requestedClave);
  const clave = subject?.clave_materia || requestedClave;
  const students = studentsInSubject(clave);
  const todayRecords = db().attendance.filter(
    (record) => record.materia_clave === clave && record.fecha === today,
  );
  const recordedToday = new Set(todayRecords.map((record) => record.alumno_codigo));
  // Una sesión solo está completa cuando cada alumno inscrito tiene un estado guardado.
  const passedToday = students.length > 0 && students.every((student) => recordedToday.has(student.codigo));
  const attendanceStartedKey = "sia:attendance-started:" + clave + ":" + today;
  const [started, setStarted] = useState(() => {
    try {
      return !passedToday && sessionStorage.getItem(attendanceStartedKey) === "true";
    } catch {
      return false;
    }
  });
  const [busy, setBusy] = useState(false);
  const [showAlreadyPassed, setShowAlreadyPassed] = useState(false);
  const [repeating, setRepeating] = useState(false);
  const [editRequested, setEditRequested] = useState(false);
  const hasHistory = db().attendance.some((record) => record.materia_clave === clave);

  // A stored "started" flag must never reopen the live roll call after any
  // attendance for this subject/date has been persisted. This also cleans up
  // stale tabs and applies uniformly to every subject.
  useEffect(() => {
    try {
      if (passedToday && !repeating && !started) {
        sessionStorage.removeItem(attendanceStartedKey);
        sessionStorage.removeItem(
          "sia:attendance:" + (user?.code ?? "") + ":" + clave + ":" + today + ":index",
        );
      } else if (started) {
        sessionStorage.setItem(attendanceStartedKey, "true");
      } else {
        sessionStorage.removeItem(attendanceStartedKey);
      }
    } catch {
      /* storage unavailable */
    }
  }, [passedToday, repeating, started, attendanceStartedKey, user?.code, clave, today]);

  function beginAttendance() {
    if (passedToday) {
      setShowAlreadyPassed(true);
      return;
    }
    setRepeating(false);
    setStarted(true);
  }

  function repeatAttendance() {
    setShowAlreadyPassed(false);
    setRepeating(true);
    setStarted(true);
  }

  if (bootstrapping) return <p role="status">Cargando alumnos y asistencia…</p>;
  if (!subject)
    return (
      <div>
        <p role="alert">
          Materia no encontrada o clave ambigua. Selecciona la impartición desde Mis materias.
        </p>
        <Link to="/profesor/clases">Volver a Mis materias</Link>
      </div>
    );

  return (
    <div className="teacher-class-page">
      <Link to="/profesor/clases" className="teacher-back-link">
        <ArrowLeft /> Volver a materias
      </Link>
      <header className="teacher-class-heading">
        <div>
          <p className="teacher-eyebrow">
            {displaySubjectCode(subject)} · {subject.semestre}° semestre · Grupo {subject.grupo}
          </p>
          <h2>{subject.nombre}</h2>
          <p>
            Aulas{" "}
            {db()
              .schedules.filter((s) => s.materia_clave === clave)
              .map((s) => s.aula)
              .filter((a, i, all) => a && all.indexOf(a) === i)
              .join(", ") || "Sin verificar"}{" "}
            · {students.length} alumnos inscritos
          </p>
        </div>
        <div className="teacher-class-actions">
          {(!started || passedToday) && (
            <Button className="teacher-primary-action" onClick={beginAttendance}>
              {passedToday ? "Pase de lista" : "Pase de lista"}
            </Button>
          )}
          <Button
            variant="outline"
            className="teacher-edit-action"
            disabled={busy || !hasHistory}
            onClick={() => setEditRequested(true)}
          >
            Editar asistencias
          </Button>
        </div>
      </header>

      {started && (!passedToday || repeating) && user && (
        <InteractiveAttendance
          key={`${clave}|${today}`}
          students={students}
          subjectCode={clave}
          teacherCode={user.code}
          date={today}
          mode={repeating ? "edit" : "new"}
          onBusyChange={setBusy}
          onFinished={() => {
            setStarted(false);
            setRepeating(false);
            toast.success("Pase de lista finalizado");
          }}
        />
      )}
      <HistoryTable
        clave={clave}
        students={students}
        teacherCode={user?.code ?? ""}
        disabled={busy}
        editRequested={editRequested}
        onEditRequested={() => setEditRequested(false)}
      />
      <AlertDialog open={showAlreadyPassed} onOpenChange={setShowAlreadyPassed}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" />
              Asistencia ya registrada
            </AlertDialogTitle>
            <AlertDialogDescription>
              Todos los alumnos tienen un registro para hoy. Puedes repetir el pase completo o editar registros específicos.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col-reverse gap-2 sm:flex-col sm:items-stretch">
            <AlertDialogAction onClick={repeatAttendance} className="teacher-primary-action w-full">
              Repetir pase de lista
            </AlertDialogAction>
            <Button
              variant="outline"
              className="teacher-edit-action w-full"
              onClick={() => {
                setShowAlreadyPassed(false);
                setEditRequested(true);
              }}
            >
              Editar
            </Button>
            <AlertDialogCancel className="w-full">Cancelar</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function HistoryTable({
  clave,
  students,
  teacherCode,
  disabled,
  editRequested,
  onEditRequested,
}: {
  clave: string;
  students: {
    codigo: string;
    nombre: string;
    apellido_paterno: string;
    apellido_materno: string;
  }[];
  teacherCode: string;
  disabled: boolean;
  editRequested: boolean;
  onEditRequested: () => void;
}) {
  useDbVersion();
  const draftKey = "sia:attendance-edit:" + teacherCode + ":" + clave;
  const [editing, setEditing] = useState(() => {
    try {
      return Object.keys(JSON.parse(sessionStorage.getItem(draftKey) || "{}")).length > 0;
    } catch {
      return false;
    }
  });
  const [draft, setDraft] = useState<Record<string, AttendanceStatus>>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(draftKey) || "{}") as Record<
        string,
        AttendanceStatus
      >;
    } catch {
      return {};
    }
  });
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    try {
      if (Object.keys(draft).length) sessionStorage.setItem(draftKey, JSON.stringify(draft));
      else sessionStorage.removeItem(draftKey);
    } catch {
      /* storage unavailable */
    }
  }, [draft, draftKey]);
  useEffect(() => {
    if (editRequested) {
      setEditing(true);
      onEditRequested();
    }
  }, [editRequested, onEditRequested]);
  const records = db().attendance.filter((record) => record.materia_clave === clave);
  const dates = Array.from(new Set(records.map((record) => record.fecha))).sort();
  const byKey = new Map<string, AttendanceStatus>();
  for (const record of records) byKey.set(`${record.alumno_codigo}|${record.fecha}`, record.estado);

  function statusFor(code: string, date: string) {
    const key = `${code}|${date}`;
    return draft[key] ?? byKey.get(key);
  }
  function cycle(code: string, date: string) {
    const key = `${code}|${date}`;
    const current = statusFor(code, date);
    const next: AttendanceStatus =
      current === "asistencia" ? "falta" : current === "falta" ? "justificada" : "asistencia";
    setDraft((previous) => ({ ...previous, [key]: next }));
  }
  async function saveChanges() {
    if (!teacherCode || saving) return;
    setSaving(true);
    try {
      for (const [key, estado] of Object.entries(draft)) {
        const [alumno_codigo, fecha] = key.split("|");
        await recordAttendance({
          alumno_codigo,
          materia_clave: clave,
          fecha,
          estado,
          registrado_por: teacherCode,
          mode: "edit",
        });
      }
      setDraft({});
      try {
        sessionStorage.removeItem(draftKey);
      } catch {
        /* storage unavailable */
      }
      setEditing(false);
      toast.success("Cambios de asistencia guardados.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "No se pudieron guardar todos los cambios.",
      );
    } finally {
      setSaving(false);
    }
  }

  function fmt(date: string) {
    const [, month, day] = date.split("-");
    return `${day}/${month}`;
  }

  return (
    <Card className="teacher-history-panel">
      <div className="teacher-history-heading">
        <div>
          <h3>Historial de asistencia</h3>
          <p>
            {dates.length} sesiones registradas · {students.length} alumnos
          </p>
        </div>
        {editing ? (
          <div className="teacher-history-actions">
            <Button
              variant="outline"
              className="teacher-cancel-button"
              disabled={saving}
              onClick={() => {
                setDraft({});
                try {
                  sessionStorage.removeItem(draftKey);
                } catch {
                  /* storage unavailable */
                }
                setEditing(false);
              }}
            >
              Cancelar
            </Button>
            <Button
              className="teacher-primary-action teacher-save-button"
              disabled={saving || Object.keys(draft).length === 0}
              onClick={() => void saveChanges()}
            >
              {saving ? "Guardando…" : "Guardar cambios"}
            </Button>
          </div>
        ) : null}
      </div>
      {dates.length === 0 ? (
        <p className="teacher-history-empty">Aún no hay sesiones registradas para esta materia.</p>
      ) : (
        <>
          {editing && (
            <p className="teacher-edit-hint">
              Selecciona una celda para cambiar su estado: Asistencia → Falta → Justificada. Los
              cambios se aplican al pulsar «Guardar cambios».
            </p>
          )}
          <HorizontalScroller>
            <table className="teacher-history-table">
              <thead>
                <tr>
                  <th className="teacher-number-sticky">#</th>
                  <th className="teacher-student-sticky">Alumno</th>
                  {dates.map((date) => (
                    <th key={date}>{fmt(date)}</th>
                  ))}
                  <th>Total</th>
                  <th>%</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student) => {
                  const attended = dates.filter((date) => {
                    const status = statusFor(student.codigo, date);
                    return status === "asistencia" || status === "justificada";
                  }).length;
                  const percent = dates.length ? Math.round((attended / dates.length) * 100) : 0;
                  return (
                    <tr key={student.codigo}>
                      <td className="teacher-number-sticky">{students.indexOf(student) + 1}</td>
                      <td className="teacher-student-sticky">
                        <strong>
                          {student.nombre} {student.apellido_paterno}
                        </strong>
                        <small>{student.codigo}</small>
                      </td>
                      {dates.map((date) => {
                        const status = statusFor(student.codigo, date);
                        return (
                          <td key={date}>
                            {editing ? (
                              <button
                                type="button"
                                className="teacher-history-cell-button"
                                disabled={saving || disabled}
                                onClick={() => cycle(student.codigo, date)}
                                aria-label={`Cambiar asistencia de ${student.nombre} el ${date}`}
                              >
                                <AttendanceCell status={status} />
                              </button>
                            ) : (
                              <AttendanceCell status={status} />
                            )}
                          </td>
                        );
                      })}
                      <td className="teacher-total-cell">
                        {attended}/{dates.length}
                      </td>
                      <td className="teacher-percent-cell">{percent}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </HorizontalScroller>
          {editing && (
            <div className="teacher-status-legend">
              <span>
                <Check /> Asistencia
              </span>
              <span>
                <X /> Falta
              </span>
              <span>
                <AlertTriangle /> Justificada
              </span>
            </div>
          )}
        </>
      )}
    </Card>
  );
}

/** Contenedor con desplazamiento horizontal y una barra deslizable siempre visible (también en móvil). */
function HorizontalScroller({ children }: { children: ReactNode }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(false);
  const [position, setPosition] = useState(0);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const measure = () => {
      const max = el.scrollWidth - el.clientWidth;
      setOverflow(max > 1);
      setPosition(max > 0 ? Math.round((el.scrollLeft / max) * 1000) : 0);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    el.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", measure);
    };
  }, []);

  function onSlide(value: number) {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollLeft = (value / 1000) * (el.scrollWidth - el.clientWidth);
    setPosition(value);
  }

  return (
    <>
      <div ref={scrollRef} className="teacher-history-scroll">
        {children}
      </div>
      {overflow && (
        <input
          type="range"
          min={0}
          max={1000}
          value={position}
          onChange={(event) => onSlide(Number(event.target.value))}
          className="teacher-history-hscroll"
          aria-label="Desplazar la tabla de asistencias horizontalmente"
        />
      )}
    </>
  );
}

function AttendanceCell({ status }: { status?: AttendanceStatus }) {
  if (status === "asistencia")
    return <Check className="teacher-status-present" aria-label="Asistencia" />;
  if (status === "falta") return <X className="teacher-status-absent" aria-label="Falta" />;
  if (status === "justificada")
    return <AlertTriangle className="teacher-status-justified" aria-label="Justificada" />;
  return <Minus className="teacher-status-empty" aria-label="Sin registro" />;
}
