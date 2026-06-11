import { useState, type ReactNode } from "react";
import { Link, Navigate, useNavigate, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { LogOut, Menu, Moon, Sun, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { LOGO_COLOR, LOGO_WHITE } from "@/lib/brand";
import { firstName } from "@/utils/name";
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

  // Single active item: longest matching prefix wins.
  const activeTo = items
    .filter((it) => path === it.to || path.startsWith(it.to + "/"))
    .sort((a, b) => b.to.length - a.to.length)[0]?.to;

  // Logo block — identical visual size whether sidebar is expanded or collapsed.
  const LogoBlock = (
    <Link to="/" className="flex items-center justify-center" aria-label="Inicio">
      <img
        src={logo}
        alt="SIA Prepa Tala"
        className="h-16 w-auto object-contain"
        draggable={false}
      />
    </Link>
  );

  return (
    <div className="flex min-h-screen w-full bg-background text-foreground">
      {/* Columna izquierda desktop: bloque fijo del logo + sidebar colapsable debajo */}
      <div className="hidden lg:flex sticky top-0 h-screen flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground">
        {/* Bloque del logo — ancho y altura fijos, independiente del colapso */}
        <div className="w-72 h-24 shrink-0 flex items-center justify-between gap-2 border-b border-sidebar-border px-4">
          <div className="flex-1 flex items-center justify-center">{LogoBlock}</div>
          <button
            onClick={() => setCollapsed((v) => !v)}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-sidebar-accent"
            aria-label={collapsed ? "Expandir" : "Colapsar"}
          >
            <Menu className="h-4 w-4" />
          </button>
        </div>

        {/* Sidebar: solo la navegación se colapsa */}
        <aside
          className={cn(
            "flex flex-1 min-h-0 flex-col transition-[width] duration-200",
            collapsed ? "w-[88px]" : "w-72",
          )}
        >
          <nav className="flex-1 overflow-y-auto p-3 pt-5">
            <ul className="space-y-1">
              {items.map((it) => {
                const active = it.to === activeTo;
                return (
                  <li key={it.to}>
                    <Link
                      to={it.to}
                      title={collapsed ? it.label : undefined}
                      className={cn(
                        "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                        collapsed && "justify-center px-2",
                        active
                          ? "bg-[color:var(--sia-gold)] text-[color:var(--sia-blue)] font-bold shadow-sm"
                          : "text-sidebar-foreground/85 hover:bg-[color:var(--sia-gold)]/15",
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
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <motion.aside
            initial={{ x: -280 }}
            animate={{ x: 0 }}
            className="absolute left-0 top-0 h-full w-72 bg-sidebar text-sidebar-foreground shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-sidebar-border px-4 py-5">
              {LogoBlock}
              <button onClick={() => setMobileOpen(false)} className="rounded-md p-1.5 hover:bg-sidebar-accent">
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="p-3 pt-5">
              <ul className="space-y-1">
                {items.map((it) => {
                  const active = it.to === activeTo;
                  return (
                    <li key={it.to}>
                      <Link
                        to={it.to}
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                          "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium",
                          active
                            ? "bg-[color:var(--sia-gold)] text-[color:var(--sia-blue)] font-bold"
                            : "hover:bg-[color:var(--sia-gold)]/15",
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
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-background/85 px-4 backdrop-blur lg:px-8">
          {/* LEFT — mobile menu + page title */}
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

          {/* CENTER — reservado */}
          <div className="hidden lg:block flex-1" />

          {/* RIGHT — theme + profile */}
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={toggle} aria-label="Cambiar tema">
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <div className="flex items-center gap-2 rounded-full border border-border bg-card px-2.5 py-1.5 text-xs">
              <div className="h-7 w-7 rounded-full bg-[color:var(--sia-blue)] flex items-center justify-center text-white font-semibold">
                {firstName(user.name).charAt(0) || user.name.charAt(0)}
              </div>
              <div className="hidden sm:block leading-tight pr-1">
                <div className="font-medium">{firstName(user.name) || user.name}</div>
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
