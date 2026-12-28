import { Outlet, useLocation } from "react-router-dom";
import { CalendarDays, BookOpen, LayoutDashboard } from "lucide-react";
import { AppShell, type NavItem } from "@/components/layout/AppShell";

const items: NavItem[] = [
  { to: "/profesor", label: "Inicio", icon: LayoutDashboard },
  { to: "/profesor/clases", label: "Materias", icon: BookOpen, match: ["/profesor/clase"] },
  { to: "/profesor/calendario", label: "Horario", icon: CalendarDays },
];

export default function ProfesorLayout() {
  const path = useLocation().pathname;
  const title = path === "/profesor"
    ? "Panel del profesor"
    : path === "/profesor/clases"
      ? "Mis materias"
      : path.startsWith("/profesor/clase/")
        ? "Detalle de materia"
        : path === "/profesor/perfil"
          ? "Mi perfil"
          : "Horario";
  return (
    <AppShell role="profesor" items={items} title={title}>
      <Outlet />
    </AppShell>
  );
}
