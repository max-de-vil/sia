import { useState, type ReactNode } from "react";
import { Link, Navigate, useNavigate , useLocation} from "react-router-dom";
import { motion } from "framer-motion";
import { LogOut, Menu, Moon, Sun, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { LOGO_COLOR, LOGO_WHITE } from "@/lib/brand";
import type { Role } from "@/types";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface Props {
  role: Role;
  items: NavItem[];
  children: ReactNode;
  title: string;
}

export function AppShell({ role, items, children, title }: Props) {
  const { user, logout, loading } = useAuth();
  const { theme, toggle } = useTheme();
  const nav = useNavigate();
  const path = useLocation().pathname;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-muted border-t-primary" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" />;
  if (user.role !== role) return <Navigate to="/" />;

  function onLogout() {
    logout();
    nav("/login");
  }

  const logo = theme === "dark" ? LOGO_WHITE : LOGO_COLOR;

  // Compute the single active item: the longest matching route prefix.
  const activeTo = items
    .filter((it) => path === it.to || path.startsWith(it.to + "/"))
    .sort((a, b) => b.to.length - a.to.length)[0]?.to;

  return (
    <div className="flex min-h-screen w-full bg-background text-foreground">
      {/* Sidebar desktop */}
      <aside
        className={cn(
          "hidden lg:flex sticky top-0 h-screen flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-all duration-200",
          collapsed ? "w-[88px]" : "w-72",
        )}
      >
        <div className={cn("flex flex-col items-center gap-3 border-b border-sidebar-border px-4 py-6", collapsed && "px-2 py-4") }>
          <Link to="/" className="flex flex-col items-center gap-2 overflow-hidden">
            <img
              src={logo}
              alt="Prepa Tala"
              className={cn("w-auto shrink-0 object-contain", collapsed ? "h-12" : "h-20")}
            />
            {!collapsed && (
              <span className="text-base font-bold tracking-wide text-center">PREPA TALA</span>
            )}
            {!collapsed && (
              <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">SCAA</span>
            )}
          </Link>
          <button
            onClick={() => setCollapsed((v) => !v)}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-sidebar-accent"
            aria-label="Colapsar"
          >
            <Menu className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 pt-6">
          {!collapsed && (
            <p className="mb-3 mt-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {role === "alumno"
                ? "Alumno"
                : role === "profesor"
                ? "Profesor"
                : role === "control"
                ? "Control Escolar"
                : "Administración"}
            </p>
          )}
          <ul className="space-y-0.5">
            {items.map((it) => {
              const active = it.to === activeTo;
              return (
                <li key={it.to}>
                  <Link
                    to={it.to}
                    className={cn(
                      "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                      active
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-sidebar-foreground/85 hover:bg-sidebar-accent",
                    )}
                  >
                    <it.icon className="h-4 w-4 shrink-0" />
                    {!collapsed && <span>{it.label}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>


        <div className="border-t border-sidebar-border p-3">
          <div className={cn("mb-2 flex items-center gap-2 rounded-xl bg-sidebar-accent p-2", collapsed && "justify-center")}>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gold text-xs font-semibold text-[color:var(--gold-foreground)]">
              {user.name.charAt(0)}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{user.name}</p>
                <p className="truncate text-[11px] text-muted-foreground">{user.code}</p>
              </div>
            )}
          </div>
          <button
            onClick={onLogout}
            className={cn(
              "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-sidebar-accent hover:text-foreground",
              collapsed && "justify-center",
            )}
          >
            <LogOut className="h-4 w-4" />
            {!collapsed && "Cerrar sesión"}
          </button>
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <motion.aside
            initial={{ x: -280 }}
            animate={{ x: 0 }}
            className="absolute left-0 top-0 h-full w-72 bg-sidebar text-sidebar-foreground shadow-2xl"
          >
            <div className="flex flex-col items-center gap-2 border-b border-sidebar-border px-4 py-6">
              <img src={logo} alt="Prepa Tala" className="h-20 w-auto object-contain" />
              <span className="text-base font-bold tracking-wide">PREPA TALA</span>
              <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">SCAA</span>
              <button onClick={() => setMobileOpen(false)} className="absolute right-3 top-3 rounded-md p-1.5 hover:bg-sidebar-accent">
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="p-3 pt-6">
              <ul className="space-y-0.5">
                {items.map((it) => {
                  const active = it.to === activeTo;
                  return (
                    <li key={it.to}>
                      <Link
                        to={it.to}
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                          "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium",
                          active ? "bg-primary text-primary-foreground" : "hover:bg-sidebar-accent",
                        )}
                      >
                        <it.icon className="h-4 w-4" />
                        {it.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
            <div className="absolute bottom-0 left-0 right-0 border-t border-sidebar-border p-3">
              <button onClick={onLogout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-sidebar-accent">
                <LogOut className="h-4 w-4" /> Cerrar sesión
              </button>
            </div>
          </motion.aside>
        </div>
      )}

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-background/80 px-4 backdrop-blur lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-md p-2 hover:bg-muted lg:hidden"
              aria-label="Menú"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate text-lg font-semibold tracking-tight">{title}</h1>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={toggle} aria-label="Cambiar tema">
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <div className="hidden md:flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs">
              <div className="h-6 w-6 rounded-full bg-gold flex items-center justify-center text-[color:var(--gold-foreground)] font-semibold">
                {user.name.charAt(0)}
              </div>
              <div className="leading-tight">
                <div className="font-medium">{user.name}</div>
                <div className="text-muted-foreground">{user.code}</div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
