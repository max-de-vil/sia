import { useEffect, useState } from "react";
import { AlertTriangle, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { db, useDbVersion } from "@/lib/dataStore";
import { recordAttendance } from "@/services/teacherService";
import type { Student } from "@/types";

interface Props {
  students: Student[];
  subjectCode: string;
  teacherCode: string;
  date: string;
  mode?: "new" | "edit";
  onBusyChange: (busy: boolean) => void;
  onFinished?: () => void;
}
export function InteractiveAttendance({ students, subjectCode, teacherCode, date, mode = "new", onBusyChange, onFinished }: Props) {
  useDbVersion();
  const draftKey = "sia:attendance:" + teacherCode + ":" + subjectCode + ":" + date;
  const [index, setIndex] = useState(() => {
    if (mode === "edit") return 0;
    const records = db().attendance.filter((record) => record.materia_clave === subjectCode && record.fecha === date);
    const recorded = new Set(records.map((record) => record.alumno_codigo));
    const firstPending = students.findIndex((item) => !recorded.has(item.codigo));
    if (firstPending >= 0) return firstPending;
    try { return Math.min(Number(sessionStorage.getItem(draftKey + ":index") || 0), Math.max(0, students.length - 1)); }
    catch { return 0; }
  });
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [finished, setFinished] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (mode !== "new") return;
    try { sessionStorage.setItem(draftKey + ":index", String(index)); } catch { /* storage unavailable */ }
  }, [draftKey, index, mode]);

  const student = students[index];
  const records = db().attendance.filter((record) => record.materia_clave === subjectCode && record.fecha === date);
  const statuses = new Map(records.map((record) => [record.alumno_codigo, record.estado]));
  const pending = students.filter((item) => !statuses.has(item.codigo)).length;
  const present = records.filter((record) => record.estado === "asistencia").length;
  const absent = records.filter((record) => record.estado === "falta").length;
  const justified = records.filter((record) => record.estado === "justificada").length;

  async function mark(status: "asistencia" | "falta") {
    if (!student || saving) return;
    setSaving(true); onBusyChange(true); setError("");
    try {
      await recordAttendance({
        alumno_codigo: student.codigo,
        materia_clave: subjectCode,
        fecha: date,
        estado: status,
        registrado_por: teacherCode,
        mode,
      });
      if (mode === "edit") {
        if (index < students.length - 1) setIndex(index + 1);
        else setConfirming(true);
      } else {
        const savedCodes = new Set(
          db().attendance
            .filter((record) => record.materia_clave === subjectCode && record.fecha === date)
            .map((record) => record.alumno_codigo),
        );
        const nextPending = students.findIndex((item, position) => position > index && !savedCodes.has(item.codigo));
        const firstPending = students.findIndex((item) => !savedCodes.has(item.codigo));
        if (nextPending >= 0) setIndex(nextPending);
        else if (firstPending >= 0) setIndex(firstPending);
        else setConfirming(true);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar el registro.");
    } finally {
      setSaving(false); onBusyChange(false);
    }
  }

  if (students.length === 0) return <p className="teacher-empty-state">No hay alumnos inscritos en esta materia.</p>;
  return (
    <section className="teacher-live-attendance">
      <div className="teacher-live-progress">
        <span>{mode === "edit" ? "Repetición" : "Alumno"} {Math.min(index + 1, students.length)} de {students.length}</span>
        <span>{date.split("-").reverse().join("/")}</span>
      </div>
      {finished ? (
        <div className="teacher-live-finished"><Check /><h3>Pase de lista finalizado</h3><p>El registro de esta sesión quedó guardado.</p></div>
      ) : student ? (
        <>
          <div className="teacher-live-student">
            <span>Alumno actual</span>
            <h3>{student.nombre} {student.apellido_paterno} {student.apellido_materno}</h3>
            <p>{student.codigo}</p>
          </div>
          <div className="teacher-live-actions">
            <Button disabled={saving} onClick={() => void mark("falta")} className="teacher-mark-absent"><X /> Falta</Button>
            <Button disabled={saving} onClick={() => void mark("asistencia")} className="teacher-mark-present"><Check /> Asistencia</Button>
          </div>
          {error && <p role="alert" className="teacher-attendance-error">{error}</p>}
        </>
      ) : null}
      <Button variant="outline" disabled={saving || finished || pending > 0} onClick={() => setConfirming(true)} className="teacher-finish-button">
        {pending > 0 ? `Faltan ${pending} alumnos por registrar` : "Confirmar pase de lista"}
      </Button>
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{pending > 0 ? "Aún hay alumnos pendientes" : "¿Confirmar pase de lista?"}</AlertDialogTitle>
            <AlertDialogDescription>
              Se registraron {present} asistencias, {absent} faltas y {justified} justificadas.
              {pending > 0 ? ` Faltan ${pending} alumnos por marcar. Continúa el registro antes de confirmar.` : " Todos los alumnos tienen un registro."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending > 0}>Volver al pase de lista</AlertDialogCancel>
            <AlertDialogAction disabled={pending > 0} onClick={() => {
              setFinished(true);
              setConfirming(false);
              try { sessionStorage.removeItem(draftKey + ":index"); } catch { /* storage unavailable */ }
              onFinished?.();
            }}>
              Confirmar finalización
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
