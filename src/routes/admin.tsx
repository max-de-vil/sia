import { Outlet, useLocation } from "react-router-dom";
import {
  BarChart3,
  Building2,
  FileSpreadsheet,
  GraduationCap,
  LayoutDashboard,
  ListChecks,
  Upload,
  Users,
} from "lucide-react";
import { AppShell, type NavItem } from "@/components/layout/AppShell";

const items: NavItem[] = [
  { to: "/admin", label: "Inicio", icon: LayoutDashboard },
  { to: "/admin/usuarios", label: "Usuarios", icon: Users },
  { to: "/admin/carreras", label: "Carreras", icon: Building2 },
  { to: "/admin/grupos", label: "Grupos", icon: GraduationCap },
  { to: "/admin/materias", label: "Materias", icon: ListChecks },
  { to: "/admin/horarios", label: "Asignación de horarios", icon: FileSpreadsheet },
  { to: "/admin/importar", label: "Importar CSV", icon: Upload },
  { to: "/admin/estadisticas", label: "Estadísticas", icon: BarChart3 },
];

export default function AdminLayout() {
  const path = useLocation().pathname;
  const titleMap: Record<string, string> = {
    "/admin": "Panel administrativo",
    "/admin/usuarios": "Usuarios",
    "/admin/carreras": "Carreras",
    "/admin/grupos": "Grupos",
    "/admin/materias": "Materias",
    "/admin/horarios": "Asignación de horarios",
    "/admin/importar": "Importación CSV",
    "/admin/estadisticas": "Estadísticas institucionales",
  };
  return (
    <AppShell role="admin" items={items} title={titleMap[path] ?? "Administración"}>
      <Outlet />
    </AppShell>
  );
}
