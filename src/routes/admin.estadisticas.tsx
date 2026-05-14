import { createFileRoute } from "@tanstack/react-router";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { db } from "@/mock/store";
import { adminService } from "@/services/adminService";
import { Card } from "@/components/ui/card";

export const Route = createFileRoute("/admin/estadisticas")({ component: Page });

function Page() {
  const data = db();
  const stats = adminService.stats();

  const byCarrera = data.carreras.map((c) => ({
    name: c.clave,
    alumnos: data.students.filter((s) => s.carrera === c.clave).length,
  }));

  const states = data.attendance.reduce(
    (acc, a) => { acc[a.estado] = (acc[a.estado] || 0) + 1; return acc; },
    {} as Record<string, number>,
  );
  const pie = [
    { name: "Asistencia", value: states.asistencia || 0, color: "var(--success)" },
    { name: "Falta", value: states.falta || 0, color: "var(--danger)" },
    { name: "Justificada", value: states.justificada || 0, color: "var(--warning)" },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Object.entries(stats).map(([k, v]) => (
          <Card key={k} className="p-5">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{k}</p>
            <p className="mt-2 text-3xl font-bold">{v}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">Alumnos por carrera</h3>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byCarrera}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="alumnos" fill="var(--gold)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">Distribución de asistencia</h3>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pie} dataKey="value" nameKey="name" innerRadius={60} outerRadius={100} paddingAngle={2}>
                  {pie.map((p, i) => <Cell key={i} fill={p.color} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 flex justify-center gap-4 text-xs">
            {pie.map((p) => (
              <span key={p.name} className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ background: p.color }} /> {p.name}: <b>{p.value}</b>
              </span>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
