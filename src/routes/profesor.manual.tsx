import { useMemo, useState } from "react";

import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { listMySubjects, recordAttendance, studentsInSubject } from "@/services/teacherService";
import { db } from "@/lib/dataStore";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { AttendanceStatusCell, nextStatus } from "@/components/attendance/AttendanceStatusCell";
import { playConfirm } from "@/utils/sound";
import type { AttendanceStatus } from "@/types";

function fmtShort(d: string) {
  const [, m, day] = d.split("-");
  return `${day}/${m}`;
}

export default function ManualEdit() {
  const { user } = useAuth();
  const subjects = user ? listMySubjects(user.code) : [];
  const [subj, setSubj] = useState(subjects[0]?.clave_materia ?? "");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [filter, setFilter] = useState("");
  const [_v, bump] = useState(0);

  const studs = useMemo(() => (subj ? studentsInSubject(subj) : []), [subj, _v]);
  const filtered = studs.filter(
    (s) =>
      !filter ||
      `${s.codigo} ${s.nombre} ${s.apellido_paterno}`.toLowerCase().includes(filter.toLowerCase()),
  );

  // Collect dates from existing attendance for the subject + always include the
  // currently selected date so the user can add asistencia on a brand new day.
  const dates = useMemo(() => {
    if (!subj) return [] as string[];
    const set = new Set<string>(
      db()
        .attendance.filter((a) => a.materia_clave === subj)
        .map((a) => a.fecha),
    );
    if (date) set.add(date);
    return Array.from(set).sort();
  }, [subj, date, _v]);

  const records = useMemo(
    () => (subj ? db().attendance.filter((a) => a.materia_clave === subj) : []),
    [subj, _v],
  );
  const byKey = useMemo(() => {
    const m = new Map<string, AttendanceStatus>();
    for (const r of records) m.set(`${r.alumno_codigo}|${r.fecha}`, r.estado);
    return m;
  }, [records]);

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

  async function cycle(alumno_codigo: string, fecha: string) {
    if (!user || !subj) return;
    const current = byKey.get(`${alumno_codigo}|${fecha}`);
    const estado = nextStatus(current);
    try {
      await recordAttendance({
        alumno_codigo,
        materia_clave: subj,
        fecha,
        estado,
        registrado_por: user.code,
      });
      playConfirm();
      bump((n) => n + 1);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Error al guardar");
    }
  }

  return (
    <Card className="p-4 sm:p-6">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="mb-1 block text-xs text-muted-foreground">Materia</label>
          <Select value={subj} onValueChange={setSubj}>
            <SelectTrigger className="w-[260px]">
              <SelectValue placeholder="Selecciona…" />
            </SelectTrigger>
            <SelectContent>
              {subjects.map((s) => (
                <SelectItem key={s.clave_materia} value={s.clave_materia}>
                  {s.nombre} · Grupo {s.grupo} · {s.period_name || "Legado"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="mb-1 block text-xs text-muted-foreground">Fecha</label>
          <Input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-[180px]"
          />
        </div>
        <div className="flex-1 min-w-[180px]">
          <label className="mb-1 block text-xs text-muted-foreground">Buscar alumno</label>
          <Input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Código o nombre…"
          />
        </div>
      </div>

      {!subj ? (
        <p className="mt-8 text-sm text-muted-foreground">Selecciona una materia.</p>
      ) : filtered.length === 0 ? (
        <p className="mt-8 text-sm text-muted-foreground">Sin alumnos.</p>
      ) : (
        <>
          <p className="mt-4 text-[11px] text-muted-foreground sm:hidden">
            Desliza horizontalmente para ver todas las fechas →
          </p>
          <div className="mt-3 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
            <table className="min-w-max w-full text-sm border-separate border-spacing-0">
              <thead>
                <tr className="text-left text-xs uppercase text-muted-foreground">
                  <th className="sticky left-0 z-10 bg-card py-2 pr-3 border-b border-border min-w-[170px]">
                    Alumno
                  </th>
                  {dates.map((d) => (
                    <th
                      key={d}
                      className={`py-2 px-2 text-center font-medium border-b border-border min-w-[48px] ${d === date ? "text-gold" : ""}`}
                      title={d}
                    >
                      {fmtShort(d)}
                    </th>
                  ))}
                  <th className="py-2 pl-3 pr-2 text-right border-b border-border min-w-[56px]">
                    %
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => {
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
                          <td
                            key={d}
                            className={`py-1 px-1 text-center border-b border-border/60 ${d === date ? "bg-gold/5" : ""}`}
                          >
                            <AttendanceStatusCell
                              status={st}
                              editable
                              onClick={() => cycle(s.codigo, d)}
                            />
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
          <p className="mt-3 text-[11px] text-muted-foreground">
            Toca una celda para alternar: Presente → Falta → Justificada.
          </p>
        </>
      )}
    </Card>
  );
}
