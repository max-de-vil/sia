import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { LOGIN_BG, LOGO_WHITE, LOGO_COLOR } from "@/lib/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";

function dashboardPath(role?: string) {
  if (role === "alumno") return "/alumno";
  if (role === "profesor") return "/profesor";
  if (role === "admin") return "/admin";
  return "/login";
}

export default function LoginPage() {
  const { login, user } = useAuth();
  const nav = useNavigate();
  const [code, setCode] = useState("");
  const [pwd, setPwd] = useState("");
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const u = await login(code, pwd, remember);
      toast.success(`Bienvenido, ${u.name}`);
      nav(dashboardPath(u.role));
    } catch (err: any) {
      toast.error(err?.message || "No se pudo iniciar sesión");
    } finally {
      setLoading(false);
    }
  }

  function handleLogoClick(e: React.MouseEvent) {
    if (user) {
      e.preventDefault();
      nav(dashboardPath(user.role));
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden">
      <img src={LOGIN_BG} alt="" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-br from-black/85 via-black/60 to-black/85" />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-7xl flex-col items-center justify-center px-4 py-10 lg:flex-row lg:gap-20">
        {/* Brand side (desktop) */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="hidden flex-1 items-center justify-center lg:flex"
        >
          <button
            type="button"
            onClick={handleLogoClick}
            className="group block focus:outline-none"
            aria-label="Inicio"
          >
            <img
              src={LOGO_WHITE}
              alt="Universidad"
              className="h-32 w-auto opacity-95 transition-opacity group-hover:opacity-100 [image-rendering:-webkit-optimize-contrast]"
              draggable={false}
            />
          </button>
        </motion.div>

        {/* Login card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="glass-dark w-full max-w-md rounded-3xl p-8 sm:p-10 text-white shadow-2xl"
        >
          {/* Mobile logo (clickable) */}
          <div className="mb-8 flex justify-center lg:hidden">
            <button
              type="button"
              onClick={handleLogoClick}
              className="focus:outline-none"
              aria-label="Inicio"
            >
              <img src={LOGO_WHITE} alt="Universidad" className="h-16 w-auto" draggable={false} />
            </button>
          </div>

          <h2 className="text-center text-2xl font-semibold tracking-tight sm:text-3xl">
            Iniciar sesión
          </h2>

          <form onSubmit={onSubmit} className="mt-8 space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="code" className="text-white/85">Código institucional</Label>
              <Input
                id="code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Ej. A1001"
                required
                autoComplete="username"
                className="h-11 border-white/20 bg-white/10 text-white placeholder:text-white/40 focus-visible:ring-gold"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pwd" className="text-white/85">Contraseña</Label>
              <div className="relative">
                <Input
                  id="pwd"
                  type={show ? "text" : "password"}
                  value={pwd}
                  onChange={(e) => setPwd(e.target.value)}
                  required
                  autoComplete="current-password"
                  className="h-11 border-white/20 bg-white/10 pr-10 text-white placeholder:text-white/40 focus-visible:ring-gold"
                />
                <button
                  type="button"
                  onClick={() => setShow((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-white/70 hover:text-white"
                  aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}
                >
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-sm">
              <label className="flex cursor-pointer items-center gap-2 text-white/80">
                <Checkbox
                  checked={remember}
                  onCheckedChange={(v) => setRemember(!!v)}
                  className="border-white/40 data-[state=checked]:bg-gold data-[state=checked]:text-black"
                />
                Recordar sesión
              </label>
              <Link to="/recuperar" className="text-white/80 underline-offset-4 hover:text-gold hover:underline">
                Olvidé mi contraseña
              </Link>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="h-11 w-full bg-gold text-[color:var(--gold-foreground)] hover:bg-gold/90"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Acceder"}
            </Button>
          </form>

          <div className="mt-6 border-t border-white/10 pt-4 text-center text-sm text-white/70">
            ¿Primera vez?{" "}
            <Link to="/activar-cuenta" className="font-medium text-gold hover:underline">
              Activar cuenta
            </Link>
          </div>
        </motion.div>
      </div>

      {/* Footer institucional (visible en todas las pantallas, discreto) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 pb-5">
        <p className="text-center text-[11px] font-medium uppercase tracking-[0.2em] text-white/45">
          CUVALLES — Sistema Integral de Asistencia
        </p>
      </div>

      {/* Hidden logo color (for reference / future use, also clickable) */}
      <img src={LOGO_COLOR} alt="" className="hidden" />
    </div>
  );
}
