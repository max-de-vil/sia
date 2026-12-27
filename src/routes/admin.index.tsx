import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Search, Users, CalendarDays } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { adminService } from "@/services/adminService";
import { db, useDbVersion } from "@/lib/dataStore";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Period = "weekly" | "fortnight" | "monthly";
const PERIOD_DAYS: Record<Period, number> = { weekly: 7, fortnight: 15, monthly: 30 };

export default function AdminHome() {
  useDbVersion();
  const data = db();
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState<Period>("weekly");
  const students = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return data.students.filter((s) =>
      `${s.codigo} ${s.nombre} ${s.apellido_paterno} ${s.apellido_materno} ${s.correo}`.toLowerCase().includes(q),
    ).slice(0, 8);
  }, [data.students, query]);

  const chartData = useMemo(() => {
    const days = PERIOD_DAYS[period];
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - (days - 1));
    const rows: Record<string, any> = {};
    for (let i = 0; i < days; i++) {
      const date = new Date(start);
      date.setDate(start.getDate() + i);
      const key = date.toISOString().slice(0, 10);
      rows[key] = { fecha: date.toLocaleDateString("es-MX", { day: "2-digit", month: "short" }), matutino: 0, vespertino: 0, matTotal: 0, vesTotal: 0 };
    }
    data.attendance.forEach((record) => {
      if (!rows[record.fecha]) return;
      const student = data.students.find((s) => s.codigo === record.alumno_codigo);
      if (!student) return;
      const morning = student.turno === "matutino";
      const row = rows[record.fecha];
      if (morning) {
        row.matTotal++;
        if (record.estado === "asistencia") row.matutino++;
      } else {
        row.vesTotal++;
        if (record.estado === "asistencia") row.vespertino++;
      }
    });
    return Object.values(rows).map((row: any) => ({
      fecha: row.fecha,
      matutino: row.matTotal ? Math.round(row.matutino / row.matTotal * 100) : 0,
      vespertino: row.vesTotal ? Math.round(row.vespertino / row.vesTotal * 100) : 0,
    }));
  }, [data.attendance, data.students, period]);

  const totalStudents = data.students.length;
  const matches = students.length;
  return (
    <div className="teacher-dashboard teacher-home-v2 space-y-5">
      <motion.section className="teacher-hero" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
        <div><h2 className="teacher-glow-title">Inicio</h2><p className="mt-1 text-sm text-muted-foreground">Consulta de alumnos y asistencia institucional.</p></div>
      </motion.section>

      <Card className="p-4 sm:p-5">
        <div className="mb-3 flex items-center gap-2"><Search className="h-4 w-4 text-cyan-300" /><h3 className="font-semibold">Buscar alumnos</h3></div>
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nombre, código o correo del alumno…" className="max-w-xl" />
        {query.trim() && <div className="mt-3 space-y-2">
          {students.map((s) => <div key={s.codigo} className="rounded-xl border border-border bg-card/70 p-3">
            <p className="font-semibold">{s.nombre} {s.apellido_paterno} {s.apellido_materno}</p>
            <p className="text-xs text-muted-foreground">{s.codigo} · {s.correo}</p>
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              <span className="rounded-md bg-muted px-2 py-1">{s.carrera}</span><span className="rounded-md bg-muted px-2 py-1">{s.grado}° · {s.grupo}</span><span className="rounded-md bg-muted px-2 py-1 capitalize">{s.turno}</span><span className="rounded-md bg-muted px-2 py-1">{s.estatus}</span>
            </div>
          </div>)}
          {matches === 0 || students.length === 0 ? <p className="text-sm text-muted-foreground">No se encontraron alumnos.</p> : null}
        </div>}
        {!query.trim() && <p className="mt-2 text-xs text-muted-foreground">{totalStudents.toLocaleString("es-MX")} alumnos registrados. Escribe para consultar sus datos.</p>}
      </Card>

      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-cyan-300" /><div><h3 className="font-semibold">Asistencia por turno</h3><p className="text-xs text-muted-foreground">Porcentaje de asistencias registradas sobre el total de registros.</p></div></div>
          <Tabs value={period} onValueChange={(v) => setPeriod(v as Period)}>
            <TabsList><TabsTrigger value="weekly">Semanal</TabsTrigger><TabsTrigger value="fortnight">Quincenal</TabsTrigger><TabsTrigger value="monthly">Mensual</TabsTrigger></TabsList>
          </Tabs>
        </div>
        <div className="mt-4 h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(150,170,220,.16)" />
              <XAxis dataKey="fecha" tick={{ fontSize: 11, fill: "#aebcdd" }} interval="preserveStartEnd" />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#aebcdd" }} unit="%" />
              <Tooltip formatter={(v) => [`${v}%`, "Asistencia"]} contentStyle={{ background: "#142447", border: "1px solid #405582", borderRadius: 12 }} />
              <Legend />
              <Bar dataKey="matutino" name="Matutino" fill="#6682ff" radius={[4,4,0,0]} />
              <Bar dataKey="vespertino" name="Vespertino" fill="#28b7c5" radius={[4,4,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}
