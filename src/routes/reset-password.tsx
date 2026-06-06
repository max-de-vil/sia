import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Loader2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { LOGO_WHITE } from "@/lib/brand";
import { supabase } from "@/lib/supabase";
import { setNewPassword } from "@/services/authService";
import AuthVideoBackground from "@/components/AuthVideoBackground";
import AuthTopBar from "@/components/layout/AuthTopBar";

export default function ResetPasswordPage() {
  const [pwd, setPwd] = useState("");
  const [pwd2, setPwd2] = useState("");
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [done, setDone] = useState(false);
  const nav = useNavigate();

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        toast.error("Enlace de recuperación inválido o expirado");
        nav("/recuperar");
        return;
      }
      setReady(true);
    })();
  }, [nav]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (pwd.length < 6) return toast.error("Mínimo 6 caracteres");
    if (pwd !== pwd2) return toast.error("Las contraseñas no coinciden");
    setLoading(true);
    try {
      await setNewPassword(pwd);
      setDone(true);
      toast.success("Contraseña actualizada");
      setTimeout(async () => {
        await supabase.auth.signOut();
        nav("/login");
      }, 900);
    } catch (err: any) {
      toast.error(err?.message || "No se pudo actualizar la contraseña");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden">
      <AuthVideoBackground />
      <div className="absolute inset-0 z-[1] bg-[rgba(16,27,58,0.55)]" />
      <AuthTopBar />
      <div className="relative z-10 mx-auto flex min-h-screen max-w-md items-center justify-center px-4">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-dark w-full rounded-3xl p-8 text-white shadow-2xl"
        >
          <div className="flex flex-col items-center text-center mb-6">
            <img src={LOGO_WHITE} alt="" className="h-12 mb-3" />
            <h1 className="text-2xl font-semibold tracking-tight">Nueva contraseña</h1>
          </div>

          {!ready ? (
            <div className="flex justify-center py-6">
              <Loader2 className="h-6 w-6 animate-spin text-gold" />
            </div>
          ) : done ? (
            <div className="text-center space-y-4">
              <CheckCircle2 className="mx-auto h-14 w-14 text-[color:var(--success)]" />
              <p>Listo, redirigiendo al login…</p>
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
              <Button disabled={loading} className="h-11 w-full bg-gold text-black hover:bg-gold/90">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Actualizar"}
              </Button>
            </form>
          )}
        </motion.div>
      </div>
    </div>
  );
}
