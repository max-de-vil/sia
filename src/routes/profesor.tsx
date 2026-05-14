import { Outlet, createFileRoute, useRouterState } from "@tanstack/react-router";
import { Calendar, ClipboardList, LayoutDashboard, Pencil, Users } from "lucide-react";
import { AppShell, type NavItem } from "@/components/layout/AppShell";

const items: NavItem[] = [
  { to: "/profesor", label: "Inicio", icon: LayoutDashboard },
  { to: "/profesor/calendario", label: "Calendario", icon: Calendar },
  { to: "/profesor/clases", label: "Mis clases", icon: ClipboardList },
  { to: "/profesor/grupos", label: "Grupos en riesgo", icon: Users },
  { to: "/profesor/manual", label: "Edición manual", icon: Pencil },
];

export const Route = createFileRoute("/profesor")({
  component: ProfesorLayout,
});

function ProfesorLayout() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const titleMap: Record<string, string> = {
    "/profesor": "Panel del profesor",
    "/profesor/calendario": "Agenda semanal",
    "/profesor/clases": "Mis clases",
    "/profesor/grupos": "Grupos en riesgo",
    "/profesor/manual": "Edición manual",
  };
  let title = titleMap[path];
  if (!title && path.startsWith("/profesor/clase")) title = "Pase de lista";
  return (
    <AppShell role="profesor" items={items} title={title ?? "Profesor"}>
      <Outlet />
    </AppShell>
  );
}
