import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ArrowRight, Building2, GraduationCap, ListChecks, Upload, Users } from "lucide-react";
import { adminService } from "@/services/adminService";
import { Card } from "@/components/ui/card";

export const Route = createFileRoute("/admin/")({
  component: AdminHome,
});

function AdminHome() {
  const s = adminService.stats();
  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
        <p className="text-sm text-muted-foreground">Panel</p>
        <h2 className="text-3xl font-bold tracking-tight">Administración general</h2>
      </motion.div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi icon={Users} label="Alumnos" value={s.students} to="/admin/usuarios" />
        <Kpi icon={Users} label="Profesores" value={s.teachers} to="/admin/usuarios" />
        <Kpi icon={ListChecks} label="Materias" value={s.subjects} to="/admin/materias" />
        <Kpi icon={Building2} label="Carreras" value={s.carreras} to="/admin/carreras" />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="p-6">
          <h3 className="text-lg font-semibold">Importación masiva</h3>
          <p className="mt-1 text-sm text-muted-foreground">Carga alumnos, profesores, materias y horarios desde archivos CSV.</p>
          <Link to="/admin/importar" className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-gold hover:underline">
            Importar CSV <ArrowRight className="h-3 w-3" />
          </Link>
        </Card>
        <Card className="p-6">
          <h3 className="text-lg font-semibold">Estadísticas</h3>
          <p className="mt-1 text-sm text-muted-foreground">Visualiza KPIs institucionales y tendencias de asistencia.</p>
          <Link to="/admin/estadisticas" className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-gold hover:underline">
            Ver estadísticas <ArrowRight className="h-3 w-3" />
          </Link>
        </Card>
      </div>
    </div>
  );
}

function Kpi({ icon: Icon, label, value, to }: any) {
  return (
    <Link to={to}>
      <Card className="p-5 transition hover:border-gold">
        <div className="flex items-center justify-between">
          <span className="text-xs uppercase tracking-wide text-muted-foreground">{label}</span>
          <Icon className="h-4 w-4 text-muted-foreground" />
        </div>
        <p className="mt-3 text-3xl font-bold">{value}</p>
      </Card>
    </Link>
  );
}
