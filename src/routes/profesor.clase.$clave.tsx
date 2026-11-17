import { useCallback, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, AlertTriangle, Check, Minus, Pause, Play, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { db, useDbVersion } from "@/lib/dataStore";
import { recordAttendance, studentsInSubject } from "@/services/teacherService";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Scanner } from "@/components/attendance/Scanner";
import { playConfirm } from "@/utils/sound";
import { InteractiveAttendance } from "@/components/attendance/InteractiveAttendance";
import { QrCode, ListChecks } from "lucide-react";

interface ScanEvent {
  code: string;
  name: string;
  ts: number;
  ok: boolean;
  msg?: string;
}

export default function ClasePage() {
  const { clave } = useParams() as Record<string, string>;
  const { user, bootstrapping } = useAuth();
  useDbVersion();
  const subject = db().subjects.find((s) => s.clave_materia === clave);
  const [active, setActive] = useState(false);
  const [mode, setMode] = useState<"qr" | "cards">("qr");
  const [cardsBusy, setCardsBusy] = useState(false);
  const [events, setEvents] = useState<ScanEvent[]>([]);
  const today = new Date().toISOString().slice(0, 10);

  const studentsBySubject = studentsInSubject(clave);

  const handleScan = useCallback(
    (raw: string) => {
      if (!user || !subject) return;
      const code = raw.trim().toUpperCase();
      // El profesor solo opera con alumnos ya inscritos en esta materia.
      const student = studentsInSubject(clave).find((s) => s.codigo.toUpperCase() === code);

      if (!student) {
        toast.error("Alumno no inscrito en esta materia");
        setEvents((e) =>
          [
            {
              code,
              name: "(no inscrito)",
              ts: Date.now(),
              ok: false,
              msg: "Alumno no inscrito en esta materia",
            },
            ...e,
          ].slice(0, 50),
        );
        return;
      }

      recordAttendance({
        alumno_codigo: student.codigo,
        materia_clave: clave,
        fecha: today,
        estado: "asistencia",
        registrado_por: user.code,
      })
        .then((res) => {
          if (res.created) {
            toast.success(`✓ ${student.nombre} ${student.apellido_paterno} registrado`, {
              duration: 1200,
            });
            playConfirm();
          } else {
            toast.info(`Ya marcado: ${student.nombre}`, { duration: 900 });
          }
        })
        .catch((err: unknown) =>
          toast.error(err instanceof Error ? err.message : "Error al registrar"),
        );
      setEvents((e) =>
        [
          {
            code: student.codigo,
            name: `${student.nombre} ${student.apellido_paterno}`,
            ts: Date.now(),
            ok: true,
          },
          ...e,
        ].slice(0, 50),
      );
    },
    [user, subject, clave, today],
  );

  if (bootstrapping) return <p role="status">Cargando alumnos y asistencia…</p>;
  if (!subject) return <p role="alert">Materia no encontrada.</p>;

  const presentToday = db().attendance.filter(
    (a) => a.materia_clave === clave && a.fecha === today && a.estado !== "falta",
  ).length;

  return (
    <div className="space-y-6">
      <Link
        to="/profesor/clases"
        className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="mr-1 h-4 w-4" /> Volver a mis clases
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">{subject.nombre}</h2>
          <p className="text-sm text-muted-foreground">
            {subject.clave_materia} · Grupo {subject.grupo} · Aula {subject.aula}
          </p>
        </div>
        {mode === "qr" && (
          <div className="flex items-center gap-3">
            {!active ? (
              <Button
                onClick={() => setActive(true)}
                className="bg-gold text-black hover:bg-gold/90"
              >
                <Play className="mr-2 h-4 w-4" /> Iniciar asistencia
              </Button>
            ) : (
              <Button variant="outline" onClick={() => setActive(false)}>
                <Pause className="mr-2 h-4 w-4" /> Finalizar
              </Button>
            )}
          </div>
        )}
      </div>

      <div
        role="group"
        aria-label="Método de pase de lista"
        className="glass-card inline-flex flex-wrap gap-2 rounded-2xl p-1.5"
      >
        <Button
          variant={mode === "qr" ? "default" : "outline"}
          aria-pressed={mode === "qr"}
          disabled={cardsBusy}
          onClick={() => setMode("qr")}
        >
          <QrCode />
          Escanear QR
        </Button>
        <Button
          variant={mode === "cards" ? "default" : "outline"}
          aria-pressed={mode === "cards"}
          onClick={() => {
            setActive(false);
            setMode("cards");
          }}
        >
          <ListChecks />
          Lista interactiva
        </Button>
      </div>

      <div hidden={mode !== "cards"}>
        {user && (
          <InteractiveAttendance
            key={`${clave}|${today}`}
            students={studentsBySubject}
            subjectCode={clave}
            teacherCode={user.code}
            date={today}
            onBusyChange={setCardsBusy}
          />
        )}
      </div>

      {mode === "qr" && (
        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <Card className="glass-card p-4">
            {active ? (
              <Scanner onScan={handleScan} active={active} />
            ) : (
              <div className="aspect-[4/3] flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/30 text-center p-6">
                <p className="text-sm text-muted-foreground">Cámara apagada</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Pulsa "Iniciar asistencia" para activar el escáner real.
                </p>
              </div>
            )}
            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
              <Mini label="Inscritos" v={studentsBySubject.length} />
              <Mini label="Presentes hoy" v={presentToday} c="text-[color:var(--success)]" />
              <Mini label="Eventos" v={events.length} />
            </div>
          </Card>

          <Card className="glass-card p-4">
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Registro en vivo
            </h3>
            {events.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aún no hay escaneos en esta sesión.</p>
            ) : (
              <ul className="max-h-[420px] space-y-2 overflow-y-auto">
                <AnimatePresence initial={false}>
                  {events.map((e) => (
                    <motion.li
                      key={e.ts}
                      initial={{ opacity: 0, x: 12 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0 }}
                      className={`flex items-center gap-3 rounded-xl border p-3 ${e.ok ? "border-[color:var(--success)]/30 bg-[color:var(--success)]/5" : "border-[color:var(--danger)]/30 bg-[color:var(--danger)]/5"}`}
                    >
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-full ${e.ok ? "bg-[color:var(--success)]/20 text-[color:var(--success)]" : "bg-[color:var(--danger)]/20 text-[color:var(--danger)]"}`}
                      >
                        {e.ok ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{e.name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {e.code} {e.msg ? `· ${e.msg}` : ""}
                        </p>
                      </div>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            )}
          </Card>
        </div>
      )}

      <HistoryTable clave={clave} students={studentsBySubject} />
    </div>
  );
}

function HistoryTable({
  clave,
  students,
}: {
  clave: string;
  students: {
    codigo: string;
    nombre: string;
    apellido_paterno: string;
    apellido_materno: string;
  }[];
}) {
  const records = db().attendance.filter((a) => a.materia_clave === clave);
  const dates = Array.from(new Set(records.map((r) => r.fecha))).sort();
  const byKey = new Map<string, "asistencia" | "falta" | "justificada">();
  for (const r of records) byKey.set(`${r.alumno_codigo}|${r.fecha}`, r.estado);

  function pctFor(codigo: string) {
    if (dates.length === 0) return 0;
    let attended = 0;
    let counted = 0;
    for (const d of dates) {
      const st = byKey.get(`${codigo}|${d}`);
      if (!st) continue;
      counted++;
      if (st === "asistencia" || st === "justificada") attended++;
    }
    return counted === 0 ? 0 : Math.round((attended / counted) * 100);
  }

  function fmt(d: string) {
    // YYYY-MM-DD → DD/MM
    const [, m, day] = d.split("-");
    return `${day}/${m}`;
  }

  return (
    <Card className="glass-card p-4">
      <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        Historial de asistencia · {dates.length} sesión{dates.length === 1 ? "" : "es"}
      </h3>
      {dates.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Aún no se ha registrado asistencia para esta materia.
        </p>
      ) : (
        <>
          <p className="mb-2 text-[11px] text-muted-foreground sm:hidden">
            Desliza horizontalmente para ver todas las fechas →
          </p>
          <div className="overflow-x-auto -mx-4 px-4">
            <table className="min-w-max w-full text-sm border-separate border-spacing-0">
              <thead>
                <tr className="text-left text-xs uppercase text-muted-foreground">
                  <th className="sticky left-0 z-10 bg-card py-2 pr-3 border-b border-border min-w-[150px]">
                    Alumno
                  </th>
                  {dates.map((d) => (
                    <th
                      key={d}
                      className="py-2 px-2 text-center font-medium border-b border-border min-w-[44px]"
                    >
                      {fmt(d)}
                    </th>
                  ))}
                  <th className="py-2 pl-3 pr-2 text-right border-b border-border min-w-[56px]">
                    %
                  </th>
                </tr>
              </thead>
              <tbody>
                {students.map((s) => {
                  const pct = pctFor(s.codigo);
                  return (
                    <tr key={s.codigo}>
                      <td className="sticky left-0 z-10 bg-card py-2 pr-3 border-b border-border/60 whitespace-nowrap">
                        <div className="text-sm leading-tight">
                          {s.nombre} {s.apellido_paterno}
                        </div>
                        <div className="font-mono text-[10px] text-muted-foreground">
                          {s.codigo}
                        </div>
                      </td>
                      {dates.map((d) => {
                        const st = byKey.get(`${s.codigo}|${d}`);
                        return (
                          <td key={d} className="py-2 px-2 text-center border-b border-border/60">
                            <AttendanceCell status={st} />
                          </td>
                        );
                      })}
                      <td className="py-2 pl-3 pr-2 text-right font-semibold border-b border-border/60">
                        <span
                          className={
                            pct >= 90
                              ? "text-[color:var(--success)]"
                              : pct >= 80
                                ? "text-gold"
                                : "text-[color:var(--danger)]"
                          }
                        >
                          {pct}%
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Card>
  );
}

function AttendanceCell({ status }: { status?: "asistencia" | "falta" | "justificada" }) {
  if (status === "asistencia")
    return <Check className="inline h-4 w-4 text-[color:var(--success)]" aria-label="Presente" />;
  if (status === "falta")
    return <X className="inline h-4 w-4 text-[color:var(--danger)]" aria-label="Falta" />;
  if (status === "justificada")
    return <AlertTriangle className="inline h-4 w-4 text-gold" aria-label="Justificada" />;
  return <Minus className="inline h-3 w-3 text-muted-foreground" aria-label="Sin registro" />;
}

function Mini({ label, v, c }: { label: string; v: number; c?: string }) {
  return (
    <div className="rounded-md bg-muted p-2">
      <p className={`text-base font-bold ${c ?? ""}`}>{v}</p>
      <p className="text-[10px] text-muted-foreground">{label}</p>
    </div>
  );
}
