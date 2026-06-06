import { useState, type ReactNode } from "react";
import { Link, Navigate, useNavigate, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { LogOut, Menu, X, PanelLeftClose, PanelLeft } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import type { Role } from "@/types";
import { cn } from "@/lib/utils";
import { TopBar } from "@/components/layout/TopBar";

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

export function AppShell({ role, items, children, title: _title }: Props) {
  const { user, logout, loading } = useAuth();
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

  const activeTo = items
    .filter((it) => path === it.to || path.startsWith(it.to + "/"))
    .sort((a, b) => b.to.length - a.to.length)[0]?.to;

  return (
    <div className="flex min-h-screen w-full flex-col bg-background text-foreground">
      <TopBar onOpenMobile={() => setMobileOpen(true)} showMobileMenu />

      <div className="flex flex-1 min-h-0 w-full">
        {/* Sidebar desktop */}
        <aside
          className={cn(
            "hidden lg:flex sticky top-16 h-[calc(100vh-4rem)] flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-200",
            collapsed ? "w-[76px]" : "w-64",
          )}
        >
          <div className="flex items-center justify-end px-3 py-3">
            <button
              onClick={() => setCollapsed((v) => !v)}
              className="rounded-md p-1.5 text-muted-foreground hover:bg-sidebar-accent"
              aria-label={collapsed ? "Expandir" : "Colapsar"}
              title={collapsed ? "Expandir" : "Colapsar"}
            >
              {collapsed ? <PanelLeft className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 pb-3">
            <ul className="space-y-1">
              {items.map((it) => {
                const active = it.to === activeTo;
                return (
                  <li key={it.to}>
                    <Link
                      to={it.to}
                      title={collapsed ? it.label : undefined}
                      className={cn(
                        "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                        collapsed && "justify-center px-2",
                        active
                          ? "bg-[var(--sia-gold)] text-[var(--sia-blue)] font-bold shadow-sm dark:bg-[var(--gold)] dark:text-[var(--gold-foreground)]"
                          : "text-sidebar-foreground/85 hover:bg-[rgba(253,205,6,0.15)] hover:text-sidebar-foreground",
                      )}
                    >
                      <it.icon className={cn("h-4 w-4 shrink-0", active && "text-[var(--sia-blue)] dark:text-[var(--gold-foreground)]")} />
                      {!collapsed && <span className="truncate">{it.label}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Solo Cerrar sesión, anclado al fondo */}
          <div className="border-t border-sidebar-border p-3">
            <button
              onClick={onLogout}
              className={cn(
                "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-sidebar-accent hover:text-foreground",
                collapsed && "justify-center px-2",
              )}
              title="Cerrar sesión"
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
              className="absolute left-0 top-0 h-full w-72 bg-sidebar text-sidebar-foreground shadow-2xl flex flex-col"
            >
              <div className="flex items-center justify-between px-4 py-4 border-b border-sidebar-border">
                <span className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Navegación</span>
                <button onClick={() => setMobileOpen(false)} className="rounded-md p-1.5 hover:bg-sidebar-accent">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto p-3">
                <ul className="space-y-1">
                  {items.map((it) => {
                    const active = it.to === activeTo;
                    return (
                      <li key={it.to}>
                        <Link
                          to={it.to}
                          onClick={() => setMobileOpen(false)}
                          className={cn(
                            "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium",
                            active
                              ? "bg-[var(--sia-gold)] text-[var(--sia-blue)] font-bold dark:bg-[var(--gold)] dark:text-[var(--gold-foreground)]"
                              : "hover:bg-[rgba(253,205,6,0.15)]",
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
              <div className="border-t border-sidebar-border p-3">
                <button onClick={onLogout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-sidebar-accent">
                  <LogOut className="h-4 w-4" /> Cerrar sesión
                </button>
              </div>
            </motion.aside>
          </div>
        )}

        {/* Main */}
        <div className="flex min-w-0 flex-1 flex-col">
          <main className="flex-1 px-4 py-6 lg:px-8 lg:py-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
