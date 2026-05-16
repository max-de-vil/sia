import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Loader2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { LOGIN_BG, LOGO_WHITE } from "@/lib/brand";
import { supabase } from "@/lib/supabase";
import { completeActivation } from "@/services/authService";
import { useAuth } from "@/context/AuthContext";

export default function AuthCallbackPage() {
  const [params] = useSearchParams();
  const code = params.get("institutional_code") ?? "";
  const [email, setEmail] = useState("");
  const [pwd, setPwd] = useState("");
  const [pwd2, setPwd2] = useState("");
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [done, setDone] = useState(false);
  const { refresh } = useAuth();
  const nav = useNavigate();

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user) {
        toast.error("Sesión de activación expirada");
        nav("/login");
        return;
      }
      setEmail(data.user.email ?? "");
      setReady(true);
    })();
  }, [nav]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (pwd.length < 6) return toast.error("Mínimo 6 caracteres");
    if (pwd !== pwd2) return toast.error("Las contraseñas no coinciden");
    setLoading(true);
    try {
      await completeActivation(code, email, pwd);
      await refresh();
      setDone(true);
      toast.success("Cuenta activada");
      setTimeout(() => nav("/"), 800);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "No se pudo activar la cuenta";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden">
      <img src={LOGIN_BG} alt="" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-black/70" />
      <div className="relative z-10 mx-auto flex min-h-screen max-w-md items-center justify-center px-4">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-dark w-full rounded-3xl p-8 text-white shadow-2xl"
        >
          <div className="flex flex-col items-center text-center mb-6">
            <img src={LOGO_WHITE} alt="" className="h-12 mb-3" />
            <h1 className="text-2xl font-semibold tracking-tight">Crea tu contraseña</h1>
            <p className="mt-1 text-sm text-white/70">{email}</p>
          </div>

          {!ready ? (
            <div className="flex justify-center py-6">
              <Loader2 className="h-6 w-6 animate-spin text-gold" />
            </div>
          ) : done ? (
            <div className="text-center space-y-4">
              <CheckCircle2 className="mx-auto h-14 w-14 text-[color:var(--success)]" />
              <p>Cuenta activada con éxito. Redirigiendo…</p>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-4">
              <div>
                <Label className="text-white/85">Nueva contraseña</Label>
                <Input
                  type="password"
                  value={pwd}
                  onChange={(e) => setPwd(e.target.value)}
                  required
                  minLength={6}
                  className="mt-1.5 h-11 border-white/20 bg-white/10 text-white"
                />
              </div>
              <div>
                <Label className="text-white/85">Confirmar contraseña</Label>
                <Input
                  type="password"
                  value={pwd2}
                  onChange={(e) => setPwd2(e.target.value)}
                  required
                  minLength={6}
                  className="mt-1.5 h-11 border-white/20 bg-white/10 text-white"
                />
              </div>
              <Button
                disabled={loading}
                className="h-11 w-full bg-gold text-black hover:bg-gold/90"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Activar cuenta"}
              </Button>
            </form>
          )}
        </motion.div>
      </div>
    </div>
  );
}
