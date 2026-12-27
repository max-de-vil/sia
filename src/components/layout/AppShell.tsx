import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link, Navigate, useNavigate, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { LogOut, Menu, X, ChevronDown, Mail, Hash, UserRound } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { LOGO_WHITE } from "@/lib/brand";
import { firstName } from "@/utils/name";
import type { Role } from "@/types";
import { cn } from "@/lib/utils";

export interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  /** Otras rutas que también marcan este apartado como activo. */
  match?: string[];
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
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLElement>(null);
  const menuToggleRef = useRef<HTMLButtonElement>(null);
  const bottomNavRef = useRef<HTMLElement>(null);
  // Dirección de la animación entre apartados: 1 = hacia la derecha del menú, -1 = hacia la izquierda.
  const pageMotion = useRef({ key: "", index: -1, dir: 0 });
  // En móvil, el panel del profesor usa logo arriba y navegación inferior.
  const mobileTabs = ["profesor", "alumno", "admin", "control"].includes(role);

  useEffect(() => {
    if (!profileOpen) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !profileRef.current?.contains(event.target) && !bottomNavRef.current?.contains(event.target)) setProfileOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, [profileOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const closeMenuOnOutsideClick = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (menuRef.current?.contains(target) || menuToggleRef.current?.contains(target)) return;
      setMobileOpen(false);
    };
    document.addEventListener("pointerdown", closeMenuOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeMenuOnOutsideClick);
  }, [mobileOpen]);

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

  const matchLength = (it: NavItem) =>
    Math.max(
      -1,
      ...[it.to, ...(it.match ?? [])].map((prefix) =>
        path === prefix || path.startsWith(prefix + "/") ? prefix.length : -1,
      ),
    );
  const activeTo = items
    .map((it) => ({ to: it.to, score: matchLength(it) }))
    .filter((it) => it.score >= 0)
    .sort((a, b) => b.score - a.score)[0]?.to;

  // Se calcula una sola vez por ruta, así StrictMode no pierde la dirección al renderizar dos veces.
  const activeIndex = items.findIndex((it) => it.to === activeTo);
  if (pageMotion.current.key !== path) {
    const previous = pageMotion.current.index;
    const dir =
      previous < 0 || activeIndex < 0 || activeIndex === previous ? 0 : activeIndex > previous ? 1 : -1;
    pageMotion.current = { key: path, index: activeIndex, dir };
  }
  const pageStyle = {
    "--sia-page-dx": `${pageMotion.current.dir * 28}px`,
    "--sia-page-dy": pageMotion.current.dir === 0 ? "10px" : "0px",
  } as CSSProperties;

  const ProfileDetails = (
    <>
      <div className="mb-3 border-b border-slate-600 pb-3">
        <div className="text-base font-bold tracking-[.04em] text-cyan-300">Datos Generales</div>
      </div>
      <div className="space-y-3">
        <div>
          <div className="text-xs text-slate-400">Nombre</div>
          <div className="font-semibold">{user.name}</div>
        </div>
        <div className="flex items-start gap-2">
          <Mail className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
          <div className="min-w-0">
            <div className="text-xs text-slate-400">Correo</div>
            <div className="min-w-0 text-sm leading-snug [overflow-wrap:anywhere]">{user.email || "No disponible"}</div>
          </div>
        </div>
        <div className="flex items-start gap-2">
          <Hash className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
          <div>
            <div className="text-xs text-slate-400">Código</div>
            <div className="font-mono">{user.code}</div>
          </div>
        </div>
      </div>
      <button
        type="button"
        onClick={onLogout}
        className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-red-400/40 bg-red-600 px-3 text-sm font-semibold text-white shadow-lg shadow-red-950/20 transition-colors hover:bg-red-500"
        aria-label="Cerrar Sesión"
        title="Cerrar Sesión"
      >
        <LogOut className="h-4 w-4" />
        Cerrar Sesión
      </button>
    </>
  );

  const LogoBlock = (
    <Link to="/" className="flex h-full items-center justify-center" aria-label="SIA - Inicio">
      <img src={LOGO_WHITE} alt="SIA Prepa Tala" className="h-24 sm:h-28 w-auto max-w-full object-contain" draggable={false} />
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
                className={cn("sia-nav-item group relative isolate flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium", active ? "is-active font-bold text-white" : "text-sidebar-foreground/85")}
              >
                {active && <motion.span layoutId="sia-active-navigation" className="sia-nav-active-bg absolute inset-0 -z-10 rounded-xl" transition={{ type: "spring", stiffness: 380, damping: 34 }} />}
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
    <div className={cn("flex min-h-screen w-full flex-col bg-background text-foreground", "sia-global-shell", ["profesor", "alumno", "admin", "control"].includes(role) && "sia-profesor-shell", mobileTabs && "sia-mobile-tabs")}>
      {/* Barra institucional independiente: el logo ya no ensancha el sidebar. */}
      <header className="professor-topbar sticky top-0 z-40 flex h-24 shrink-0 items-center gap-4 border-b border-border bg-background/95 px-4 backdrop-blur lg:px-6">
        <div className="flex h-full w-40 shrink-0 items-center justify-start sm:w-52">
          {LogoBlock}
        </div>
        <div className="hidden h-10 w-px bg-border sm:block" />
        <button
          ref={menuToggleRef}
          onClick={() => setMobileOpen((open) => !open)}
          className="rounded-md p-2 hover:bg-muted"
          aria-label={mobileOpen ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          <span className="hidden text-sm font-medium sm:inline">Menú</span>
        </button>
        <div className="min-w-0 flex-1 leading-tight">
          <h1 className="truncate text-lg font-extrabold tracking-[.08em] text-white sm:text-xl">{role === "profesor" ? "PANEL DEL PROFESOR" : title.toUpperCase()}</h1>
        </div>
        <div className="relative" ref={profileRef}>
          {role === "alumno" ? (
            <Link to="/alumno/perfil" aria-label="Abrir mi perfil" className="professor-user flex shrink-0 items-center gap-2 rounded-full border border-border bg-card px-2.5 py-1.5 text-xs">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[color:var(--sia-blue)] font-semibold text-white">
                {firstName(user.name).charAt(0) || user.name.charAt(0)}
              </span>
              <span className="hidden leading-tight text-left sm:block">
                <span className="block font-semibold">{firstName(user.name) || user.name}</span>
                <span className="block text-cyan-200">{user.code}</span>
              </span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => setProfileOpen((open) => !open)}
              aria-expanded={profileOpen}
              aria-label="Mostrar datos de la cuenta"
              className="professor-user flex shrink-0 items-center gap-2 rounded-full border border-border bg-card px-2.5 py-1.5 text-xs"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[color:var(--sia-blue)] font-semibold text-white">
                {firstName(user.name).charAt(0) || user.name.charAt(0)}
              </span>
              <span className="hidden leading-tight text-left sm:block">
                <span className="block font-semibold">{firstName(user.name) || user.name}</span>
                <span className="block text-cyan-200">{user.code}</span>
              </span>
              <ChevronDown className="hidden h-4 w-4 sm:block" />
            </button>
          )}
          {role !== "alumno" && profileOpen && (
            <>
              <div className="sia-profile-card absolute right-0 top-full z-50 mt-3 w-96 max-w-[calc(100vw-2rem)] rounded-xl border p-4 text-slate-100 shadow-2xl">
                {ProfileDetails}
              </div>
            </>
          )}
        </div>
      </header>

      {mobileOpen && (
        <div className="professor-menu-overlay fixed inset-x-0 bottom-0 top-16 z-[100]">
          <button
            type="button"
            aria-label="Cerrar menú"
            className="absolute inset-0 cursor-default bg-transparent"
            onClick={() => setMobileOpen(false)}
          />
          <motion.aside
            ref={menuRef}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className="professor-sidebar absolute bottom-0 left-0 top-0 flex w-[24.5rem] max-w-[min(24.5rem,92vw)] flex-col overflow-hidden border-r border-sidebar-border bg-sidebar text-sidebar-foreground shadow-2xl"
          >
            <Navigation mobile />
          </motion.aside>
        </div>
      )}

      <main key={path} style={pageStyle} className={cn("sia-page-enter min-w-0 w-full flex-1 overflow-x-hidden px-4 py-6 sm:px-6 lg:px-8 lg:py-8 transition-[margin,width] duration-300 ease-out", mobileOpen && "lg:ml-[16rem] lg:w-[calc(100%-16rem)]")}>
        {children}
      </main>

      {mobileTabs && (
        <nav ref={bottomNavRef} className="sia-bottom-nav" aria-label="Navegación principal">
          {profileOpen && (
            <div className="sia-profile-card sia-bottom-profile rounded-xl border p-4 text-slate-100 shadow-2xl">
              {ProfileDetails}
            </div>
          )}
          <ul>
            {items.map((it) => {
              const active = it.to === activeTo && !profileOpen;
              return (
                <li key={it.to}>
                  <Link
                    to={it.to}
                    onClick={() => setProfileOpen(false)}
                    data-active={active ? "true" : "false"}
                    aria-current={active ? "page" : undefined}
                    className="sia-bottom-nav-item"
                  >
                    <span className="sia-bottom-nav-icon"><it.icon /></span>
                    <span>{it.label}</span>
                  </Link>
                </li>
              );
            })}
            <li>
              {role === "alumno" ? (
                <Link to="/alumno/perfil" data-active={path === "/alumno/perfil" ? "true" : "false"} aria-current={path === "/alumno/perfil" ? "page" : undefined} className="sia-bottom-nav-item">
                  <span className="sia-bottom-nav-icon"><UserRound /></span>
                  <span>Perfil</span>
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => setProfileOpen((open) => !open)}
                  aria-expanded={profileOpen}
                  data-active={profileOpen ? "true" : "false"}
                  className="sia-bottom-nav-item"
                >
                  <span className="sia-bottom-nav-icon"><UserRound /></span>
                  <span>Perfil</span>
                </button>
              )}
            </li>
          </ul>
        </nav>
      )}
    </div>
  );
}
