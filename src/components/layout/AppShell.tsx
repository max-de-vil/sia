import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link, Navigate, useNavigate, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Menu, X, UserRound } from "lucide-react";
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

        <Link to={`/${role}/perfil`} aria-label="Abrir mi perfil" className="professor-user flex shrink-0 items-center gap-2 rounded-full border border-border bg-card px-2.5 py-1.5 text-xs">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[color:var(--sia-blue)] font-semibold text-white">
            {firstName(user.name).charAt(0) || user.name.charAt(0)}
          </span>
          <span className="hidden leading-tight text-left sm:block">
            <span className="block font-semibold">{firstName(user.name) || user.name}</span>
            <span className="block text-cyan-200">{user.code}</span>
          </span>
        </Link>      {mobileTabs && (
        <nav ref={bottomNavRef} className="sia-bottom-nav" aria-label="Navegación principal" style={{ position: "fixed", left: 0, right: 0, width: "100vw", maxWidth: "100vw", boxSizing: "border-box" }}>
          <ul style={{ width: "100%", maxWidth: "100%", margin: 0, padding: 0, boxSizing: "border-box" }}>
            {items.map((it) => {
              const active = it.to === activeTo;
              return (
                <li key={it.to}>
                  <Link to={it.to} data-active={active ? "true" : "false"} aria-current={active ? "page" : undefined} className="sia-bottom-nav-item">
                    <span className="sia-bottom-nav-icon"><it.icon /></span>
                    <span>{it.label}</span>
                  </Link>
                </li>
              );
            })}
            <li>
              <Link to={`/${role}/perfil`} data-active={path === `/${role}/perfil` ? "true" : "false"} aria-current={path === `/${role}/perfil` ? "page" : undefined} className="sia-bottom-nav-item">
                <span className="sia-bottom-nav-icon"><UserRound /></span>
                <span>Perfil</span>
              </Link>
            </li>
          </ul>
        </nav>
      )}
