import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { CheckCircle2, Loader2, Mail } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { LOGIN_BG, LOGO_WHITE } from "@/lib/brand";
import * as authService from "@/services/authService";

export const Route = createFileRoute("/activar-cuenta")({
  component: ActivatePage,
  head: () => ({
    meta: [
      { title: "Activación de cuenta — SCAA" },
      { name: "description", content: "Activa tu cuenta institucional para acceder al sistema." },
    ],
  }),
});

function ActivatePage() {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [pwd, setPwd] = useState("");
  const [pwd2, setPwd2] = useState("");
  const [loading, setLoading] = useState(false);

  async function onValidate(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      authService.startActivation(code, email);
      toast.success("Se ha enviado un correo de activación");
      setStep(2);
    } catch (err: any) {
      toast.error(err?.message || "Datos no válidos");
    } finally { setLoading(false); }
  }

  async function onSetPassword(e: FormEvent) {
    e.preventDefault();
    if (pwd.length < 6) return toast.error("La contraseña debe tener al menos 6 caracteres");
    if (pwd !== pwd2) return toast.error("Las contraseñas no coinciden");
    setLoading(true);
    try {
      authService.completeActivation(code, pwd);
      setStep(4);
      toast.success("Cuenta activada exitosamente");
    } catch (err: any) {
      toast.error(err?.message || "No se pudo activar la cuenta");
    } finally { setLoading(false); }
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
            <h1 className="text-2xl font-semibold tracking-tight">Activación de cuenta</h1>
            <p className="mt-1 text-sm text-white/70">
              {step === 1 && "Confirma tu identidad institucional"}
              {step === 2 && "Revisa tu correo institucional"}
              {step === 3 && "Crea tu contraseña"}
              {step === 4 && "¡Listo!"}
            </p>
          </div>

          {step === 1 && (
            <form onSubmit={onValidate} className="space-y-4">
              <div>
                <Label className="text-white/85">Código institucional</Label>
                <Input value={code} onChange={(e) => setCode(e.target.value)} required className="mt-1.5 h-11 border-white/20 bg-white/10 text-white" />
              </div>
              <div>
                <Label className="text-white/85">Correo institucional</Label>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="mt-1.5 h-11 border-white/20 bg-white/10 text-white" />
              </div>
              <Button disabled={loading} className="h-11 w-full bg-gold text-black hover:bg-gold/90">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Continuar"}
              </Button>
            </form>
          )}

          {step === 2 && (
            <div className="text-center space-y-5">
              <Mail className="mx-auto h-12 w-12 text-gold" />
              <p className="text-white/85">Se ha enviado un correo de activación a <b>{email}</b>.</p>
              <p className="text-xs text-white/60">(Demo: continúa para crear tu contraseña)</p>
              <Button onClick={() => setStep(3)} className="h-11 w-full bg-gold text-black hover:bg-gold/90">Crear contraseña</Button>
            </div>
          )}

          {step === 3 && (
            <form onSubmit={onSetPassword} className="space-y-4">
              <div>
                <Label className="text-white/85">Nueva contraseña</Label>
                <Input type="password" value={pwd} onChange={(e) => setPwd(e.target.value)} required minLength={6} className="mt-1.5 h-11 border-white/20 bg-white/10 text-white" />
              </div>
              <div>
                <Label className="text-white/85">Confirmar contraseña</Label>
                <Input type="password" value={pwd2} onChange={(e) => setPwd2(e.target.value)} required minLength={6} className="mt-1.5 h-11 border-white/20 bg-white/10 text-white" />
              </div>
              <Button disabled={loading} className="h-11 w-full bg-gold text-black hover:bg-gold/90">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Activar cuenta"}
              </Button>
            </form>
          )}

          {step === 4 && (
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} className="text-center space-y-5">
              <CheckCircle2 className="mx-auto h-14 w-14 text-[color:var(--success)]" />
              <p className="text-lg font-medium">Cuenta activada exitosamente</p>
              <Link to="/login" className="block">
                <Button className="h-11 w-full bg-gold text-black hover:bg-gold/90">Ir a iniciar sesión</Button>
              </Link>
            </motion.div>
          )}

          <div className="mt-6 text-center text-sm text-white/70">
            <Link to="/login" className="hover:text-gold">Volver al inicio de sesión</Link>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
