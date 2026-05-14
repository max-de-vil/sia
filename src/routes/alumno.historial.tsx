import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useAuth } from "@/context/AuthContext";
import { historyForStudent, listMySubjects } from "@/services/studentService";
import { fmtDate } from "@/utils/dateFmt";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/alumno/historial")({
  component: HistorialPage,
});

function HistorialPage() {
  const { user } = useAuth();
  const [filter, setFilter] = useState<string>("all");
  if (!user) return null;
  const all = historyForStudent(user.code);
  const subjects = listMySubjects(user.code);
  const filtered = useMemo(
    () => (filter === "all" ? all : all.filter((a) => a.materia_clave === filter)),
    [all, filter],
  );

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">Historial de asistencia</h3>
          <p className="text-sm text-muted-foreground">{filtered.length} registros</p>
        </div>
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="w-[240px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas las materias</SelectItem>
            {subjects.map((s) => <SelectItem key={s.clave_materia} value={s.clave_materia}>{s.nombre}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="mt-5 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs uppercase text-muted-foreground">
              <th className="py-2 pr-4">Fecha</th>
              <th className="py-2 pr-4">Materia</th>
              <th className="py-2 pr-4">Estado</th>
              <th className="py-2 pr-4">Registrado por</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => {
              const subj = subjects.find((s) => s.clave_materia === r.materia_clave);
              return (
                <tr key={r.id} className="border-b border-border/60">
                  <td className="py-2 pr-4 whitespace-nowrap">{fmtDate(r.fecha)}</td>
                  <td className="py-2 pr-4">{subj?.nombre ?? r.materia_clave}</td>
                  <td className="py-2 pr-4"><EstadoBadge e={r.estado} /></td>
                  <td className="py-2 pr-4 font-mono text-xs text-muted-foreground">{r.registrado_por}</td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr><td colSpan={4} className="py-8 text-center text-sm text-muted-foreground">Sin registros.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export function EstadoBadge({ e }: { e: "asistencia" | "falta" | "justificada" }) {
  const map = {
    asistencia: "bg-[color:var(--success)]/15 text-[color:var(--success)]",
    falta: "bg-[color:var(--danger)]/15 text-[color:var(--danger)]",
    justificada: "bg-[color:var(--warning)]/15 text-[color:var(--warning)]",
  } as const;
  const label = { asistencia: "Asistencia", falta: "Falta", justificada: "Justificada" }[e];
  return <Badge className={`${map[e]} border-0 capitalize`}>{label}</Badge>;
}
