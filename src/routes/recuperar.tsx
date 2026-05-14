import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { Loader2, KeyRound, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { LOGIN_BG, LOGO_WHITE } from "@/lib/brand";
import * as authService from "@/services/authService";

export const Route = createFileRoute("/recuperar")({
  component: RecoverPage,
  head: () => ({
    meta: [
      { title: "Recuperar contraseña — SCAA" },
      { name: "description", content: "Recupera el acceso a tu cuenta institucional." },
    ],
  }),
});

function RecoverPage() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [code, setCode] = useState("");
  const [hint, setHint] = useState("");
  const [pwd, setPwd] = useState("");
  const [pwd2, setPwd2] = useState("");
  const [loading, setLoading] = useState(false);

  async function onValidate(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const r = authService.startRecovery(code);
      setHint(r.email);
      setStep(2);
    } catch (err: any) {
      toast.error(err?.message);
    } finally { setLoading(false); }
  }

  async function onReset(e: FormEvent) {
    e.preventDefault();
    if (pwd.length < 6) return toast.error("Mínimo 6 caracteres");
    if (pwd !== pwd2) return toast.error("Las contraseñas no coinciden");
    setLoading(true);
    try {
      authService.resetPassword(code, pwd);
      setStep(3);
      toast.success("Contraseña restablecida");
    } catch (err: any) {
      toast.error(err?.message);
    } finally { setLoading(false); }
  }

  return (
    <div className="relative min-h-screen overflow-hidden">
      <img src={LOGIN_BG} alt="" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-black/70" />
      <div className="relative z-10 mx-auto flex min-h-screen max-w-md items-center justify-center px-4">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="glass-dark w-full rounded-3xl p-8 text-white shadow-2xl">
          <div className="flex flex-col items-center text-center mb-6">
            <img src={LOGO_WHITE} alt="" className="h-12 mb-3" />
            <h1 className="text-2xl font-semibold">Recuperar contraseña</h1>
          </div>

          {step === 1 && (
            <form onSubmit={onValidate} className="space-y-4">
              <div>
                <Label className="text-white/85">Código institucional</Label>
                <Input value={code} onChange={(e) => setCode(e.target.value)} required className="mt-1.5 h-11 border-white/20 bg-white/10 text-white" />
              </div>
              <Button disabled={loading} className="h-11 w-full bg-gold text-black hover:bg-gold/90">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Validar"}
              </Button>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={onReset} className="space-y-4">
              <div className="flex items-center gap-2 rounded-lg bg-white/10 p-3 text-sm">
                <KeyRound className="h-4 w-4 text-gold" />
                Enviaremos las instrucciones a <b>{hint}</b>
              </div>
              <div>
                <Label className="text-white/85">Nueva contraseña</Label>
                <Input type="password" value={pwd} onChange={(e) => setPwd(e.target.value)} required minLength={6} className="mt-1.5 h-11 border-white/20 bg-white/10 text-white" />
              </div>
              <div>
                <Label className="text-white/85">Confirmar contraseña</Label>
                <Input type="password" value={pwd2} onChange={(e) => setPwd2(e.target.value)} required minLength={6} className="mt-1.5 h-11 border-white/20 bg-white/10 text-white" />
              </div>
              <Button disabled={loading} className="h-11 w-full bg-gold text-black hover:bg-gold/90">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Restablecer"}
              </Button>
            </form>
          )}

          {step === 3 && (
            <div className="text-center space-y-5">
              <CheckCircle2 className="mx-auto h-14 w-14 text-[color:var(--success)]" />
              <p>Contraseña restablecida con éxito.</p>
              <Link to="/login" className="block">
                <Button className="h-11 w-full bg-gold text-black hover:bg-gold/90">Iniciar sesión</Button>
              </Link>
            </div>
          )}

          <div className="mt-6 text-center text-sm text-white/70">
            <Link to="/login" className="hover:text-gold">Volver</Link>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
