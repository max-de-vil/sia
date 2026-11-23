import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ListChecks,
  Loader2,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import confirmSoundAsset from "@/assets/attendance-confirmation.mp3.asset.json";
import { db, useDbVersion } from "@/lib/dataStore";
import { recordAttendance } from "@/services/teacherService";
import type { AttendanceStatus, Student } from "@/types";
import {
  attendanceSummary,
  createSelectionWriter,
  dailyStatuses,
  orderedRoster,
} from "./cardSession";

interface Props {
  students: Student[];
  subjectCode: string;
  teacherCode: string;
  date: string;
  onBusyChange: (busy: boolean) => void;
}

const statusLabels: Record<AttendanceStatus, string> = {
  asistencia: "Asistencia registrada",
  falta: "Falta registrada",
  justificada: "Justificada registrada",
};

export function InteractiveAttendance({
  students,
  subjectCode,
  teacherCode,
  date,
  onBusyChange,
}: Props) {
  useDbVersion();
  const roster = orderedRoster(students);
  const statuses = dailyStatuses(db().attendance, subjectCode, date);
  const summary = attendanceSummary(roster, statuses);
  const [index, setIndex] = useState(0);
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastChoice, setLastChoice] = useState<"asistencia" | "falta" | null>(null);
  const [checkPulse, setCheckPulse] = useState(0);
  const [sound, setSound] = useState(true);
  const [soundUnavailable, setSoundUnavailable] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const busyRef = useRef(false);
  const writeRef = useRef(createSelectionWriter(recordAttendance));
  const reducedMotion = useReducedMotion();
  const student = roster[index];

  useEffect(
    () => () => {
      audioRef.current?.pause();
    },
    [],
  );

  function playSelectionSound() {
    if (!sound) return;
    try {
      const audio = audioRef.current ?? new Audio(confirmSoundAsset.url);
      audioRef.current = audio;
      audio.currentTime = 0;
      void audio.play().catch(() => setSoundUnavailable(true));
    } catch {
      setSoundUnavailable(true);
    }
  }

  function move(next: number) {
    if (busyRef.current) return;
    setIndex(next);
    setError(null);
    setLastChoice(null);
  }

  async function select(status: "asistencia" | "falta") {
    if (!student || busyRef.current) return;
    busyRef.current = true;
    setSaving(true);
    onBusyChange(true);
    setError(null);
    setLastChoice(status);
    try {
      const outcome = await writeRef.current({
        alumno_codigo: student.codigo,
        materia_clave: subjectCode,
        fecha: date,
        estado: status,
        registrado_por: teacherCode,
      });
      if (!outcome.saved) return;
      playSelectionSound();
      if (status === "asistencia") setCheckPulse((n) => n + 1);
      if (index < roster.length - 1) setIndex(index + 1);
      else setConfirming(true);
      setLastChoice(null);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "No se pudo guardar la asistencia. Intenta de nuevo.",
      );
    } finally {
      busyRef.current = false;
      setSaving(false);
      onBusyChange(false);
    }
  }

  function returnToPending() {
    const pendingIndex = roster.findIndex((s) => !statuses.has(s.codigo));
    move(pendingIndex < 0 ? 0 : pendingIndex);
    setConfirming(false);
    setFinished(false);
    setStarted(true);
  }

  return (
    <section aria-label="Lista interactiva" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-semibold">Lista interactiva</h3>
        <Button
          variant="outline"
          size="icon"
          aria-label={sound ? "Silenciar sonido" : "Activar sonido"}
          aria-pressed={sound}
          title={sound ? "Silenciar sonido" : "Activar sonido"}
          onClick={() => {
            setSound(!sound);
            audioRef.current?.pause();
          }}
        >
          {sound ? <Volume2 /> : <VolumeX />}
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-live="polite">
        {[
          ["Pendientes", summary.pending],
          ["Asistencias", summary.present],
          ["Faltas", summary.absent],
          ["Justificadas", summary.justified],
        ].map(([label, count]) => (
          <div key={label} className="glass-card rounded-2xl px-3 py-3 text-center">
            <p className="text-2xl font-semibold tabular-nums">{count}</p>
            <p className="text-xs text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>
      {roster.length === 0 ? (
        <p role="status" className="py-10 text-center text-muted-foreground">
          No hay alumnos inscritos en esta materia.
        </p>
      ) : !started || finished ? (
        <div className="glass-card space-y-4 rounded-3xl px-6 py-10 text-center">
          <ListChecks className="mx-auto h-10 w-10 text-primary" />
          <h4 className="text-xl font-semibold">
            {finished ? "Lista finalizada" : `${roster.length} alumnos inscritos`}
          </h4>
          {finished && (
            <p className="text-sm text-muted-foreground">
              {summary.pending} pendientes sin registro.
            </p>
          )}
          <Button onClick={returnToPending}>
            <ListChecks />
            {finished ? "Revisar lista" : "Iniciar lista"}
          </Button>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span aria-live="polite">
              Alumno {index + 1} / {roster.length}
            </span>
            <span>{date.split("-").reverse().join("/")}</span>
          </div>
          <div
            className="glass-card grid min-h-56 items-center overflow-hidden rounded-3xl"
            aria-busy={saving}
          >
            <AnimatePresence mode="wait" initial={false}>
              {student && (
                <motion.div
                  key={student.codigo}
                  initial={{ opacity: reducedMotion ? 1 : 0, x: reducedMotion ? 0 : 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: reducedMotion ? 1 : 0, x: reducedMotion ? 0 : -20 }}
                  transition={{ duration: reducedMotion ? 0 : 0.18 }}
                  className="space-y-4 py-8 text-center"
                  aria-live="polite"
                >
                  <p className="text-xs font-medium uppercase text-muted-foreground">
                    {statuses.has(student.codigo)
                      ? statusLabels[statuses.get(student.codigo) ?? "asistencia"]
                      : "Pendiente"}
                  </p>
                  <h4 className="break-words text-2xl font-semibold sm:text-3xl">
                    {student.nombre} {student.apellido_paterno} {student.apellido_materno}
                  </h4>
                  <p className="font-mono text-sm text-muted-foreground">{student.codigo}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Button
              className="h-20 whitespace-normal border-0 text-lg text-white shadow-md transition-transform duration-150 hover:brightness-110 active:scale-95 bg-[linear-gradient(135deg,var(--sia-danger),color-mix(in_oklab,var(--sia-danger)_72%,black))]"
              disabled={saving || !student}
              onClick={() => void select("falta")}
              aria-label="Falta"
            >
              <X />
              Falta
            </Button>
            <Button
              className="h-20 whitespace-normal border-0 text-lg text-white shadow-md transition-transform duration-150 hover:brightness-110 active:scale-95 bg-[linear-gradient(135deg,var(--success),color-mix(in_oklab,var(--success)_70%,black))]"
              disabled={saving || !student}
              onClick={() => void select("asistencia")}
              aria-label="Asistió"
            >
              <motion.span
                key={checkPulse}
                initial={reducedMotion ? false : { scale: 0.4, rotate: -30, opacity: 0.4 }}
                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                transition={{ type: "spring", stiffness: 500, damping: 15 }}
                className="inline-flex"
              >
                <Check />
              </motion.span>
              Asistió
            </Button>
          </div>
          <div className="min-h-6" aria-live="polite">
            {saving && (
              <p
                role="status"
                className="flex items-center justify-center gap-2 text-sm text-muted-foreground"
              >
                <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />
                Guardando asistencia…
              </p>
            )}
          </div>
          {error && (
            <div role="alert" className="space-y-2 text-sm text-destructive">
              <p>{error}</p>
              <p>El alumno no se ha avanzado ni marcado con el cambio.</p>
              <Button
                variant="outline"
                disabled={saving || !lastChoice}
                onClick={() => {
                  if (lastChoice) void select(lastChoice);
                }}
              >
                <RotateCcw />
                Reintentar
              </Button>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              variant="outline"
              size="icon"
              aria-label="Alumno anterior"
              title="Alumno anterior"
              disabled={saving || index === 0}
              onClick={() => move(index - 1)}
            >
              <ArrowLeft />
            </Button>
            <Button variant="outline" disabled={saving} onClick={() => setConfirming(true)}>
              Finalizar lista
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label="Siguiente alumno sin modificar"
              title="Siguiente alumno sin modificar"
              disabled={saving || index === roster.length - 1}
              onClick={() => move(index + 1)}
            >
              <ArrowRight />
            </Button>
          </div>
        </>
      )}
      {soundUnavailable && sound && (
        <p role="status" className="text-xs text-muted-foreground">
          Sonido no disponible o bloqueado; la asistencia continúa normalmente.
        </p>
      )}
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar finalización</AlertDialogTitle>
            <AlertDialogDescription>
              {summary.present} asistencias · {summary.absent} faltas · {summary.justified}{" "}
              justificadas.{" "}
              {summary.pending > 0
                ? `${summary.pending} alumnos permanecerán pendientes, sin registrar faltas.`
                : "Todos los alumnos tienen un registro."}{" "}
              Los cambios confirmados ya están guardados.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:flex-wrap">
            <AlertDialogCancel>Seguir revisando</AlertDialogCancel>
            {summary.pending > 0 && (
              <Button variant="outline" onClick={returnToPending}>
                Volver a pendientes
              </Button>
            )}
            <AlertDialogAction onClick={() => setFinished(true)}>
              {summary.pending > 0 ? "Finalizar con pendientes" : "Confirmar finalización"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
