import { Link } from "react-router-dom";
import { Moon, Sun, LogOut, Menu } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { LOGO_COLOR, LOGO_WHITE } from "@/lib/brand";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";

interface Props {
  onOpenMobile?: () => void;
  showMobileMenu?: boolean;
}

/**
 * Barra superior institucional global.
 * - Izquierda: UDG | Prepa Tala
 * - Derecha: tema + perfil
 */
export function TopBar({ onOpenMobile, showMobileMenu }: Props) {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const prepaLogo = theme === "dark" ? LOGO_WHITE : LOGO_COLOR;

  const firstName = user?.name?.trim().split(/\s+/)[0] ?? "";
  const initial = firstName.charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-[var(--sia-blue)] text-white shadow-sm">
      <div className="flex h-16 items-center justify-between gap-3 px-4 lg:px-8">
        {/* IZQUIERDA — Logotipos institucionales */}
        <div className="flex items-center gap-3 min-w-0">
          {showMobileMenu && (
            <button
              onClick={onOpenMobile}
              className="rounded-md p-2 hover:bg-white/10 lg:hidden"
              aria-label="Menú"
            >
              <Menu className="h-5 w-5" />
            </button>
          )}

          <Link to="/" className="flex items-center gap-3 min-w-0">
            {/* UDG monogram */}
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-white/30 bg-white/10 font-extrabold tracking-tight text-white">
              <span className="text-[15px] leading-none">UDG</span>
            </div>

            {/* Separador */}
            <span className="hidden sm:block h-8 w-px bg-white/25" />

            {/* Prepa Tala */}
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-white p-1">
                <img
                  src={prepaLogo === LOGO_WHITE ? LOGO_COLOR : LOGO_COLOR}
                  alt="Prepa Tala"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="hidden md:flex flex-col leading-tight">
                <span className="text-[11px] uppercase tracking-[0.18em] text-white/70">
                  Sistema Integral de Asistencia
                </span>
                <span className="text-sm font-semibold tracking-tight">Preparatoria Regional de Tala</span>
              </div>
            </div>
          </Link>
        </div>

        {/* DERECHA — tema + perfil */}
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={toggle}
            aria-label="Cambiar tema"
            className="text-white hover:bg-white/10 hover:text-white"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>

          {user && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className="flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white hover:bg-white/15"
                  aria-label="Perfil"
                >
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--sia-gold)] text-[var(--sia-blue)] font-bold">
                    {initial}
                  </div>
                  <span className="hidden md:block font-medium">{firstName}</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="text-xs uppercase tracking-widest text-muted-foreground">
                  {labelForRole(user.role)}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={logout} className="text-destructive">
                  <LogOut className="mr-2 h-4 w-4" /> Cerrar sesión
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </header>
  );
}

function labelForRole(r: string) {
  switch (r) {
    case "alumno": return "Alumno";
    case "profesor": return "Profesor";
    case "control": return "Control Escolar";
    case "admin": return "Administrador";
    default: return r;
  }
}

export default TopBar;
