import { Outlet, useLocation } from "react-router-dom";
import { BarChart3, GraduationCap, LayoutDashboard, ListChecks, ShieldCheck, Users, FileSpreadsheet } from "lucide-react";
import { AppShell, type NavItem } from "@/components/layout/AppShell";

const items: NavItem[] = [
  { to: "/control", label: "Resumen", icon: LayoutDashboard },
  { to: "/control/asistencia", label: "Asistencia", icon: BarChart3 },
  { to: "/control/alumnos", label: "Alumnos", icon: Users },
  { to: "/control/materias", label: "Materias", icon: ListChecks },
  { to: "/control/riesgo", label: "Alumnos en riesgo", icon: ShieldCheck },
  { to: "/control/evaluacion", label: "Derecho a evaluación", icon: GraduationCap },
  { to: "/control/reportes", label: "Reportes", icon: FileSpreadsheet },
];

export default function ControlLayout() {
  const path = useLocation().pathname;
  const titleMap: Record<string, string> = {
    "/control": "Resumen institucional",
    "/control/asistencia": "Asistencia institucional",
    "/control/alumnos": "Consulta de alumnos",
    "/control/materias": "Asistencia por materia",
    "/control/riesgo": "Alumnos en riesgo",
    "/control/evaluacion": "Derecho a evaluación",
    "/control/reportes": "Reportes",
  };
  return (
    <AppShell role="control" items={items} title={titleMap[path] ?? "Control Escolar"}>
      <Outlet />
    </AppShell>
  );
}
