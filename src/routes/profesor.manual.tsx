import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { listMySubjects, recordAttendance, studentsInSubject } from "@/services/teacherService";
import { db } from "@/mock/store";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { EstadoBadge } from "./alumno.historial";
import type { AttendanceStatus } from "@/types";

export const Route = createFileRoute("/profesor/manual")({
  component: ManualEdit,
});

function ManualEdit() {
  const { user } = useAuth();
  const subjects = user ? listMySubjects(user.code) : [];
  const [subj, setSubj] = useState(subjects[0]?.clave_materia ?? "");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [filter, setFilter] = useState("");
  const [_v, bump] = useState(0); // bump rerender after edit

  const studs = useMemo(() => (subj ? studentsInSubject(subj) : []), [subj, _v]);
  const filtered = studs.filter(
    (s) => !filter || (`${s.codigo} ${s.nombre} ${s.apellido_paterno}`.toLowerCase().includes(filter.toLowerCase())),
  );

  function setEstado(alumno_codigo: string, estado: AttendanceStatus) {
    if (!user || !subj) return;
    recordAttendance({ alumno_codigo, materia_clave: subj, fecha: date, estado, registrado_por: user.code });
    toast.success(`${estado} guardada`);
    bump((n) => n + 1);
  }

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="mb-1 block text-xs text-muted-foreground">Materia</label>
          <Select value={subj} onValueChange={setSubj}>
            <SelectTrigger className="w-[260px]"><SelectValue placeholder="Selecciona…" /></SelectTrigger>
            <SelectContent>
              {subjects.map((s) => <SelectItem key={s.clave_materia} value={s.clave_materia}>{s.nombre}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="mb-1 block text-xs text-muted-foreground">Fecha</label>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-[180px]" />
        </div>
        <div className="flex-1 min-w-[180px]">
          <label className="mb-1 block text-xs text-muted-foreground">Buscar alumno</label>
          <Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Código o nombre…" />
        </div>
      </div>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase text-muted-foreground border-b border-border">
              <th className="py-2 pr-4">Código</th>
              <th className="py-2 pr-4">Alumno</th>
              <th className="py-2 pr-4">Estado actual</th>
              <th className="py-2 pr-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((s) => {
              const rec = db().attendance.find((a) => a.alumno_codigo === s.codigo && a.materia_clave === subj && a.fecha === date);
              return (
                <tr key={s.codigo} className="border-b border-border/60">
                  <td className="py-2 pr-4 font-mono text-xs">{s.codigo}</td>
                  <td className="py-2 pr-4">{s.nombre} {s.apellido_paterno}</td>
                  <td className="py-2 pr-4">{rec ? <EstadoBadge e={rec.estado} /> : <span className="text-xs text-muted-foreground">—</span>}</td>
                  <td className="py-2 pr-4 text-right">
                    <div className="inline-flex gap-1">
                      <Button size="sm" variant="outline" onClick={() => setEstado(s.codigo, "asistencia")}>Asist.</Button>
                      <Button size="sm" variant="outline" onClick={() => setEstado(s.codigo, "falta")}>Falta</Button>
                      <Button size="sm" variant="outline" onClick={() => setEstado(s.codigo, "justificada")}>Justif.</Button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr><td colSpan={4} className="py-8 text-center text-sm text-muted-foreground">Sin alumnos.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
