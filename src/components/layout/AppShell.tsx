import { useState, type ReactNode } from "react";
import { Link, Navigate, useNavigate, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { LogOut, Menu, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { LOGO_WHITE } from "@/lib/brand";
import { firstName } from "@/utils/name";
import type { Role } from "@/types";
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
  const nav = useNavigate();
  const path = useLocation().pathname;
  const [mobileOpen, setMobileOpen] = useState(false);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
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

  const LogoBlock = (
    <Link to="/" className="flex h-full items-center justify-center" aria-label="SIA - Inicio">
      <img src={LOGO_WHITE} alt="SIA Prepa Tala" className="h-11 w-auto max-w-full object-contain" draggable={false} />
    </Link>
  );

  const Navigation = ({ mobile = false }: { mobile?: boolean }) => (
    <nav className={cn("flex-1 overflow-y-auto", mobile ? "p-3 pt-5" : "p-2.5 pt-5")}>
      <ul className="space-y-1">
        {items.map((it) => {
          const active = it.to === activeTo;
          return (
            <li key={it.to}>
              <Link
                to={it.to}
                onClick={mobile ? () => setMobileOpen(false) : undefined}
                data-active={active ? "true" : "false"}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-[color:var(--sia-gold)] text-[color:var(--sia-blue)] font-bold shadow-sm"
                    : "text-sidebar-foreground/85 hover:bg-[color:var(--sia-gold)]/15",
                )}
              >
                <it.icon className="h-4 w-4 shrink-0" />
                <span>{it.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );

  return (
    <div className={cn("flex min-h-screen w-full flex-col bg-background text-foreground", role === "profesor" && "sia-profesor-shell")}>
      {/* Barra institucional independiente: el logo ya no ensancha el sidebar. */}
      <header className="professor-topbar sticky top-0 z-40 flex h-16 shrink-0 items-center gap-4 border-b border-border bg-background/95 px-4 backdrop-blur lg:px-6">
        <div className="flex h-full w-36 shrink-0 items-center justify-start sm:w-44">
          {LogoBlock}
        </div>
        <div className="hidden h-8 w-px bg-border sm:block" />
        <button
          onClick={() => setMobileOpen(true)}
          className="rounded-md p-2 hover:bg-muted lg:hidden"
          aria-label="Abrir menú"
        >
          <Menu className="h-5 w-5" />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-sm font-semibold tracking-tight sm:text-base">{title}</h1>
        <div className="professor-user flex shrink-0 items-center gap-2 rounded-full border border-border bg-card px-2.5 py-1.5 text-xs">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[color:var(--sia-blue)] font-semibold text-white">
            {firstName(user.name).charAt(0) || user.name.charAt(0)}
          </div>
          <div className="hidden leading-tight sm:block">
            <div className="font-medium">{firstName(user.name) || user.name}</div>
            <div className="text-muted-foreground">{user.code}</div>
          </div>
        </div>
        <button
          onClick={onLogout}
          className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          aria-label="Cerrar sesión"
          title="Cerrar sesión"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </header>

      <div className="flex min-h-0 flex-1">
        <aside className="professor-sidebar sticky top-16 hidden h-[calc(100vh-4rem)] w-52 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:flex">
          <Navigation />
        </aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="absolute inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
            <motion.aside
              initial={{ x: -240 }}
              animate={{ x: 0 }}
              className="absolute bottom-0 left-0 top-16 flex w-64 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-sidebar-border px-4 py-3">
                <span className="text-sm font-semibold">Menú</span>
                <button onClick={() => setMobileOpen(false)} className="rounded-md p-1.5 hover:bg-sidebar-accent" aria-label="Cerrar menú">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <Navigation mobile />
            </motion.aside>
          </div>
        )}

        <main className="min-w-0 flex-1 px-4 py-6 lg:px-7 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
