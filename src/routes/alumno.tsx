import { Outlet, createFileRoute } from "@tanstack/react-router";
import { Calendar, GraduationCap, History, IdCard, LayoutDashboard, User } from "lucide-react";
import { AppShell, type NavItem } from "@/components/layout/AppShell";
import { useRouterState } from "@tanstack/react-router";

const items: NavItem[] = [
  { to: "/alumno", label: "Inicio", icon: LayoutDashboard },
  { to: "/alumno/credencial", label: "Credencial", icon: IdCard },
  { to: "/alumno/calendario", label: "Calendario", icon: Calendar },
  { to: "/alumno/materias", label: "Materias", icon: GraduationCap },
  { to: "/alumno/historial", label: "Historial", icon: History },
  { to: "/alumno/perfil", label: "Perfil", icon: User },
];

export const Route = createFileRoute("/alumno")({
  component: AlumnoLayout,
});

function AlumnoLayout() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const titleMap: Record<string, string> = {
    "/alumno": "Mi panel académico",
    "/alumno/credencial": "Credencial digital",
    "/alumno/calendario": "Calendario semanal",
    "/alumno/materias": "Mis materias",
    "/alumno/historial": "Historial de asistencia",
    "/alumno/perfil": "Mi perfil",
  };
  return (
    <AppShell role="alumno" items={items} title={titleMap[path] ?? "Alumno"}>
      <Outlet />
    </AppShell>
  );
}
