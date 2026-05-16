import { useCallback, useMemo, useState } from "react";
import { Link , useParams} from "react-router-dom";
import { ArrowLeft, Check, Link2, Pause, Play, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { db } from "@/lib/dataStore";
import {
  isEnrolled,
  recordAttendance,
  studentsInSubject,
} from "@/services/teacherService";
import { enrollStudent } from "@/services/studentService";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Scanner } from "@/components/attendance/Scanner";
import { EstadoBadge } from "./alumno.historial";

interface ScanEvent {
  code: string;
  name: string;
  ts: number;
  ok: boolean;
  msg?: string;
}

export default function ClasePage() {
  const { clave } = useParams() as Record<string, string>;
  const { user } = useAuth();
  const subject = db().subjects.find((s) => s.clave_materia === clave);
  const [active, setActive] = useState(false);
  const [vinc, setVinc] = useState(false);
  const [events, setEvents] = useState<ScanEvent[]>([]);
  const today = new Date().toISOString().slice(0, 10);

  const studentsBySubject = useMemo(() => studentsInSubject(clave), [clave, events.length]);

  const handleScan = useCallback(
    (raw: string) => {
      if (!user || !subject) return;
      const code = raw.trim().toUpperCase();
      const allStudents = db().students;
      const student = allStudents.find((s) => s.codigo.toUpperCase() === code);

      if (!student) {
        toast.error(`Código no encontrado: ${code}`);
        setEvents((e) => [{ code, name: "(no encontrado)", ts: Date.now(), ok: false, msg: "Código no reconocido" }, ...e].slice(0, 50));
        return;
      }

      if (vinc) {
        if (isEnrolled(student.codigo, clave)) {
          toast.info(`${student.nombre} ya estaba vinculado`);
        } else {
          enrollStudent(student.codigo, clave)
            .then(() => toast.success(`Vinculado: ${student.nombre}`))
            .catch((err: any) => toast.error(err?.message || "Error al vincular"));
        }
        setEvents((e) => [{ code: student.codigo, name: `${student.nombre} ${student.apellido_paterno}`, ts: Date.now(), ok: true, msg: "Vinculado" }, ...e].slice(0, 50));
        return;
      }

      if (!isEnrolled(student.codigo, clave)) {
        toast.error(`${student.nombre} no pertenece a esta materia`);
        setEvents((e) => [{ code: student.codigo, name: `${student.nombre} ${student.apellido_paterno}`, ts: Date.now(), ok: false, msg: "No inscrito" }, ...e].slice(0, 50));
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
          if (res.created) toast.success(`Asistencia registrada: ${student.nombre}`);
          else toast.info(`Ya marcado: ${student.nombre}`);
        })
        .catch((err: any) => toast.error(err?.message || "Error al registrar"));
      setEvents((e) => [{ code: student.codigo, name: `${student.nombre} ${student.apellido_paterno}`, ts: Date.now(), ok: true }, ...e].slice(0, 50));
    },
    [user, subject, vinc, clave, today],
  );

  if (!subject) return <p>Materia no encontrada.</p>;

  const presentToday = db().attendance.filter(
    (a) => a.materia_clave === clave && a.fecha === today && a.estado !== "falta",
  ).length;

  return (
    <div className="space-y-6">
      <Link to="/profesor/clases" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="mr-1 h-4 w-4" /> Volver a mis clases
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">{subject.nombre}</h2>
          <p className="text-sm text-muted-foreground">{subject.clave_materia} · Grupo {subject.grupo} · Aula {subject.aula}</p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-sm">
            <Link2 className="h-4 w-4 text-gold" />
            Modo vinculación
            <Switch checked={vinc} onCheckedChange={setVinc} />
          </label>
          {!active ? (
            <Button onClick={() => setActive(true)} className="bg-gold text-black hover:bg-gold/90">
              <Play className="mr-2 h-4 w-4" /> Iniciar asistencia
            </Button>
          ) : (
            <Button variant="outline" onClick={() => setActive(false)}>
              <Pause className="mr-2 h-4 w-4" /> Finalizar
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Card className="p-4">
          {active ? (
            <Scanner onScan={handleScan} active={active} />
          ) : (
            <div className="aspect-[4/3] flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/30 text-center p-6">
              <p className="text-sm text-muted-foreground">Cámara apagada</p>
              <p className="mt-1 text-xs text-muted-foreground">Pulsa "Iniciar asistencia" para activar el escáner real.</p>
            </div>
          )}
          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
            <Mini label="Inscritos" v={studentsBySubject.length} />
            <Mini label="Presentes hoy" v={presentToday} c="text-[color:var(--success)]" />
            <Mini label="Eventos" v={events.length} />
          </div>
        </Card>

        <Card className="p-4">
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">Registro en vivo</h3>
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
                    <span className={`flex h-7 w-7 items-center justify-center rounded-full ${e.ok ? "bg-[color:var(--success)]/20 text-[color:var(--success)]" : "bg-[color:var(--danger)]/20 text-[color:var(--danger)]"}`}>
                      {e.ok ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{e.name}</p>
                      <p className="text-[11px] text-muted-foreground">{e.code} {e.msg ? `· ${e.msg}` : ""}</p>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </Card>
      </div>

      <Card className="p-4">
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">Lista de alumnos</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase text-muted-foreground border-b border-border">
                <th className="py-2 pr-4">Código</th>
                <th className="py-2 pr-4">Nombre</th>
                <th className="py-2 pr-4">Hoy</th>
              </tr>
            </thead>
            <tbody>
              {studentsBySubject.map((s) => {
                const rec = db().attendance.find((a) => a.alumno_codigo === s.codigo && a.materia_clave === clave && a.fecha === today);
                return (
                  <tr key={s.codigo} className="border-b border-border/60">
                    <td className="py-2 pr-4 font-mono text-xs">{s.codigo}</td>
                    <td className="py-2 pr-4">{s.nombre} {s.apellido_paterno} {s.apellido_materno}</td>
                    <td className="py-2 pr-4">
                      {rec ? <EstadoBadge e={rec.estado} /> : <span className="text-xs text-muted-foreground">Pendiente</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function Mini({ label, v, c }: { label: string; v: any; c?: string }) {
  return (
    <div className="rounded-md bg-muted p-2">
      <p className={`text-base font-bold ${c ?? ""}`}>{v}</p>
      <p className="text-[10px] text-muted-foreground">{label}</p>
    </div>
  );
}
