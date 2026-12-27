import { displaySubjectCode } from "@/services/assignmentService";
import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { db } from "@/lib/dataStore";
import { controlMetrics } from "@/services/controlService";
import { standingFor } from "@/utils/attendanceRules";

export default function ControlAlumnos() {
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const all = controlMetrics.perStudent({});
  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return all.slice(0, 100);
    return all
      .filter((s) => {
        const full =
          `${s.student.nombre} ${s.student.apellido_paterno} ${s.student.apellido_materno}`.toLowerCase();
        return (
          s.student.codigo.toLowerCase().includes(t) ||
          full.includes(t) ||
          s.student.correo.toLowerCase().includes(t)
        );
      })
      .slice(0, 100);
  }, [q, all]);

  const detail = useMemo(() => {
    if (!selected) return null;
    const s = db().students.find((x) => x.codigo === selected);
    if (!s) return null;
    const recs = db()
      .attendance.filter((a) => a.alumno_codigo === selected)
      .sort((a, b) => b.fecha.localeCompare(a.fecha));
    const agg = all.find((x) => x.student.codigo === selected);
    return { s, recs, agg };
  }, [selected, all]);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
      <Card className="p-4">
        <Input
          placeholder="Buscar por código, nombre o correo…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <div className="mt-3 max-h-[70vh] overflow-y-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Código</TableHead>
                <TableHead>Nombre</TableHead>
                <TableHead>%</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((s) => (
                <TableRow
                  key={s.student.codigo}
                  onClick={() => setSelected(s.student.codigo)}
                  className="cursor-pointer"
                >
                  <TableCell className="font-mono text-xs">{s.student.codigo}</TableCell>
                  <TableCell>
                    {s.student.nombre} {s.student.apellido_paterno}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{s.percent}%</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>

      <Card className="p-6">
        {!detail ? (
          <p className="text-sm text-muted-foreground">
            Selecciona un alumno para ver su historial.
          </p>
        ) : (
          <div className="space-y-4">
            <div>
              <h3 className="text-xl font-bold">
                {detail.s.nombre} {detail.s.apellido_paterno} {detail.s.apellido_materno}
              </h3>
              <p className="text-sm text-muted-foreground">
                {detail.s.codigo} · {detail.s.correo}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-sm">
              <Info label="Carrera" value={detail.s.carrera} />
              <Info label="Grupo" value={detail.s.grupo} />
              <Info label="Grado" value={String(detail.s.grado)} />
              <Info label="Turno" value={detail.s.turno} />
            </div>
            <div className="rounded-xl border p-4">
              <p className="text-xs uppercase tracking-wider text-muted-foreground mb-2">
                Contacto de emergencia
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                <Info label="Tutor" value={detail.s.tutor_nombre || ""} />
                <Info label="Parentesco" value={detail.s.tutor_parentesco || ""} />
                <Info label="Teléfono" value={detail.s.tutor_telefono || ""} />
              </div>
            </div>
            {detail.agg && (
              <div className="rounded-xl border p-4">
                <p className="text-xs uppercase text-muted-foreground">Asistencia</p>
                <p className="mt-1 text-3xl font-bold">{detail.agg.percent}%</p>
                <p className="text-xs">
                  {standingFor(detail.agg.percent).label} · {detail.agg.asistencias}/
                  {detail.agg.total}
                </p>
              </div>
            )}
            <div>
              <h4 className="text-sm font-semibold mb-2">Historial</h4>
              <div className="max-h-[40vh] overflow-y-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fecha</TableHead>
                      <TableHead>Materia</TableHead>
                      <TableHead>Estado</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {detail.recs.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell>{r.fecha}</TableCell>
                        <TableCell>
                          {displaySubjectCode(
                            db().subjects.find((s) => s.clave_materia === r.materia_clave) || {
                              clave_materia: r.materia_clave,
                            },
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{r.estado}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-muted/30 p-2">
      <p className="text-[11px] uppercase text-muted-foreground">{label}</p>
      <p className="font-medium capitalize">{value || "—"}</p>
    </div>
  );
}
