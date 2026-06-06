import { Link } from "react-router-dom";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/context/ThemeContext";
import { LOGO_COLOR } from "@/lib/brand";
import { Button } from "@/components/ui/button";

/**
 * Barra superior usada en pantallas de autenticación (sin usuario).
 * Mantiene la misma identidad: UDG | Prepa Tala + toggle de tema.
 */
export function AuthTopBar() {
  const { theme, toggle } = useTheme();
  return (
    <header className="absolute top-0 inset-x-0 z-20">
      <div className="flex h-16 items-center justify-between px-4 lg:px-8">
        <Link to="/login" className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md border border-white/35 bg-white/10 font-extrabold text-white">
            <span className="text-[15px] leading-none">UDG</span>
          </div>
          <span className="h-8 w-px bg-white/30" />
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-white p-1">
            <img src={LOGO_COLOR} alt="Prepa Tala" className="h-full w-full object-contain" />
          </div>
          <div className="hidden sm:flex flex-col leading-tight text-white">
            <span className="text-[10px] uppercase tracking-[0.18em] text-white/70">SIA</span>
            <span className="text-sm font-semibold tracking-tight">Preparatoria Regional de Tala</span>
          </div>
        </Link>
        <Button
          variant="ghost"
          size="icon"
          onClick={toggle}
          aria-label="Cambiar tema"
          className="text-white hover:bg-white/10 hover:text-white"
        >
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>
      </div>
    </header>
  );
}

export default AuthTopBar;
