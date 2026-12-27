import { Outlet, useLocation } from "react-router-dom";
import { FileSpreadsheet, LayoutDashboard, Users } from "lucide-react";
import { AppShell, type NavItem } from "@/components/layout/AppShell";

const items: NavItem[] = [
  { to: "/admin", label: "Inicio", icon: LayoutDashboard },
  { to: "/admin/horarios", label: "Horarios", icon: FileSpreadsheet },
  { to: "/admin/usuarios", label: "Usuarios", icon: Users },
];

export default function AdminLayout() {
  const path = useLocation().pathname;
  const titleMap: Record<string, string> = {
    "/admin": "Inicio",
    "/admin/usuarios": "Usuarios",
    "/admin/horarios": "Horarios",\n    "/admin/perfil": "Mi perfil",
  };
  return (
    <AppShell role="admin" items={items} title={titleMap[path] ?? "Administración"}>
      <Outlet />
    </AppShell>
  );
}
