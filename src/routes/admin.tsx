import { Outlet, useLocation } from "react-router-dom";
import { BarChart3, FileSpreadsheet, LayoutDashboard, Users } from "lucide-react";
import { AppShell, type NavItem } from "@/components/layout/AppShell";

const items: NavItem[] = [
  { to: "/admin", label: "Inicio", icon: LayoutDashboard },
  { to: "/admin/horarios", label: "Horarios", icon: FileSpreadsheet },
  { to: "/admin/estadisticas", label: "Estadísticas", icon: BarChart3 },
  { to: "/admin/usuarios", label: "Usuarios", icon: Users },
];

export default function AdminLayout() {
  const path = useLocation().pathname;
  const titleMap: Record<string, string> = {
    "/admin": "Inicio",
    "/admin/usuarios": "Usuarios",
    "/admin/horarios": "Horarios",
    "/admin/estadisticas": "Estadísticas",
  };
  return (
    <AppShell role="admin" items={items} title={titleMap[path] ?? "Administración"}>
      <Outlet />
    </AppShell>
  );
}
