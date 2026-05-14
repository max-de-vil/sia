import { Link, createFileRoute } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ArrowRight, ClipboardList, TrendingUp, Users } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { listMySubjects, statsForTeacher } from "@/services/teacherService";
import { todayDayKey } from "@/utils/dateFmt";
import { db } from "@/mock/store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/profesor/")({
  component: ProfesorHome,
});

function ProfesorHome() {
  const { user } = useAuth();
  if (!user) return null;
  const subjects = listMySubjects(user.code);
  const stats = statsForTeacher(user.code);
  const today = todayDayKey();
  const schedules = db().schedules;
  const todaysClasses = subjects
    .flatMap((s) => schedules.filter((sc) => sc.materia_clave === s.clave_materia && sc.dia === today).map((sc) => ({ s, sc })))
    .sort((a, b) => a.sc.hora_inicio.localeCompare(b.sc.hora_inicio));

  const totalStudents = stats.reduce((a, b) => a + b.totalStudents, 0);
  const avgAtt = stats.length ? Math.round(stats.reduce((a, b) => a + b.avgPercent, 0) / stats.length) : 0;
  const risk = stats.reduce((a, b) => a + b.riskCount, 0);

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
        <p className="text-sm text-muted-foreground">Bienvenido,</p>
        <h2 className="text-3xl font-bold tracking-tight">{user.name}</h2>
      </motion.div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi icon={ClipboardList} label="Materias" value={subjects.length} />
        <Kpi icon={Users} label="Alumnos totales" value={totalStudents} />
        <Kpi icon={TrendingUp} label="Asistencia promedio" value={`${avgAtt}%`} accent />
        <Kpi icon={Users} label="En riesgo" value={risk} danger />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <h3 className="mb-4 text-lg font-semibold">Clases de hoy</h3>
          {todaysClasses.length === 0 && <p className="text-sm text-muted-foreground">No tienes clases programadas hoy.</p>}
          <ul className="space-y-3">
            {todaysClasses.map(({ s, sc }) => (
              <li key={s.clave_materia + sc.hora_inicio} className="flex items-center justify-between rounded-xl border border-border p-4">
                <div>
                  <p className="font-semibold">{s.nombre}</p>
                  <p className="text-xs text-muted-foreground">Grupo {s.grupo} · Aula {sc.aula} · {sc.hora_inicio}–{sc.hora_fin}</p>
                </div>
                <Link to="/profesor/clase/$clave" params={{ clave: s.clave_materia }}>
                  <Button size="sm" className="bg-gold text-black hover:bg-gold/90">
                    Iniciar asistencia <ArrowRight className="ml-1 h-3 w-3" />
                  </Button>
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-6">
          <h3 className="mb-4 text-lg font-semibold">Mis materias</h3>
          <ul className="space-y-2">
            {stats.map(({ subject, avgPercent, totalStudents }) => (
              <li key={subject.clave_materia} className="flex items-center justify-between rounded-lg border border-border p-3">
                <div>
                  <p className="text-sm font-medium">{subject.nombre}</p>
                  <p className="text-[11px] text-muted-foreground">{totalStudents} alumnos</p>
                </div>
                <span className="text-sm font-bold">{avgPercent}%</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

function Kpi({ icon: Icon, label, value, accent, danger }: any) {
  return (
    <Card className={`p-5 ${accent ? "border-gold/40 bg-gradient-to-br from-gold/5 to-transparent" : ""} ${danger ? "border-[color:var(--danger)]/40" : ""}`}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
        <Icon className={`h-4 w-4 ${accent ? "text-gold" : danger ? "text-[color:var(--danger)]" : "text-muted-foreground"}`} />
      </div>
      <p className="mt-3 text-3xl font-bold tracking-tight">{value}</p>
    </Card>
  );
}
