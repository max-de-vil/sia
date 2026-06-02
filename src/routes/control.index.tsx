import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, BookOpen, Building2, GraduationCap, Percent, Users } from "lucide-react";
import { controlMetrics, type AttendanceFilters } from "@/services/controlService";
import { ControlFilters } from "@/components/control/ControlFilters";

export default function ControlHome() {
  const [filters, setFilters] = useState<AttendanceFilters>({});
  const o = useMemo(() => controlMetrics.overview(filters), [filters]);
  const series = useMemo(() => controlMetrics.series(filters, "day"), [filters]);
  const rights = useMemo(() => controlMetrics.classifyRights(filters), [filters]);

  const pie = [
    { name: "Sin riesgo", value: rights.sinRiesgo, color: "var(--success)" },
    { name: "Riesgo (ordinario)", value: rights.riesgoOrdinario, color: "var(--warning)" },
    { name: "Sin ordinario", value: rights.sinOrdinario, color: "#f97316" },
    { name: "Sin extraordinario", value: rights.sinExtraordinario, color: "var(--danger)" },
  ];

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
        <p className="text-sm text-muted-foreground">Control Escolar</p>
        <h2 className="text-3xl font-bold tracking-tight">Resumen institucional</h2>
      </motion.div>

      <ControlFilters value={filters} onChange={setFilters} fields={["from", "to", "carrera", "grupo", "grado", "turno"]} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi icon={Users} label="Alumnos" value={o.totalAlumnos} />
        <Kpi icon={Users} label="Profesores" value={o.totalProfesores} />
        <Kpi icon={BookOpen} label="Materias" value={o.totalMaterias} />
        <Kpi icon={GraduationCap} label="Grupos" value={o.totalGrupos} />
        <Kpi icon={Building2} label="Carreras" value={o.totalCarreras} />
        <Kpi icon={Percent} label="Asistencia promedio" value={`${o.promedio}%`} accent />
        <Kpi icon={AlertTriangle} label="Alumnos en riesgo" value={o.enRiesgo} tone="warn" />
        <Kpi icon={AlertTriangle} label="Sin derecho a extraordinario" value={o.sinExtraordinario} tone="danger" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">Tendencia de asistencia (%)</h3>
          <div className="h-[280px]">
            <ResponsiveContainer>
              <LineChart data={series}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="fecha" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} domain={[0, 100]} />
                <Tooltip />
                <Line type="monotone" dataKey="percent" stroke="var(--gold)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">Derecho a evaluación</h3>
          <div className="h-[280px]">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={pie} dataKey="value" nameKey="name" innerRadius={60} outerRadius={100} paddingAngle={2}>
                  {pie.map((p, i) => <Cell key={i} fill={p.color} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 flex flex-wrap justify-center gap-3 text-xs">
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

function Kpi({ icon: Icon, label, value, accent, tone }: any) {
  const toneCls = tone === "warn" ? "text-[color:var(--warning)]" : tone === "danger" ? "text-[color:var(--danger)]" : accent ? "text-gold" : "";
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <span className="text-xs uppercase tracking-wide text-muted-foreground">{label}</span>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </div>
      <p className={`mt-3 text-3xl font-bold ${toneCls}`}>{value}</p>
    </Card>
  );
}
