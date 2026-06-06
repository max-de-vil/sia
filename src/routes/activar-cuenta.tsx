import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { CheckCircle2, Loader2, Mail } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { LOGO_WHITE } from "@/lib/brand";
import { startActivation } from "@/services/authService";
import AuthVideoBackground from "@/components/AuthVideoBackground";
import AuthTopBar from "@/components/layout/AuthTopBar";

export default function ActivatePage() {
  const [step, setStep] = useState<1 | 2>(1);
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  async function onValidate(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await startActivation(code, email);
      setStep(2);
      toast.success("Correo de activación enviado");
    } catch (err: any) {
      toast.error(err?.message || "Datos no válidos");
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
            <h1 className="text-2xl font-semibold tracking-tight">Activación de cuenta</h1>
            <p className="mt-1 text-sm text-white/70">
              {step === 1 && "Confirma tu identidad institucional"}
              {step === 2 && "Revisa tu correo institucional"}
            </p>
          </div>

          {step === 1 && (
            <form onSubmit={onValidate} className="space-y-4">
              <div>
                <Label className="text-white/85">Código institucional</Label>
                <Input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  required
                  className="mt-1.5 h-11 border-white/20 bg-white/10 text-white"
                />
              </div>
              <div>
                <Label className="text-white/85">Correo institucional</Label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="mt-1.5 h-11 border-white/20 bg-white/10 text-white"
                />
              </div>
              <Button disabled={loading} className="h-11 w-full bg-gold text-black hover:bg-gold/90">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Continuar"}
              </Button>
            </form>
          )}

          {step === 2 && (
            <div className="text-center space-y-5">
              <Mail className="mx-auto h-12 w-12 text-gold" />
              <p className="text-white/85">
                Te enviamos un enlace de activación a <b>{email}</b>.
              </p>
              <p className="text-xs text-white/60">
                Abre tu correo y haz click. Te pediremos crear tu contraseña.
              </p>
              <Link to="/login" className="block">
                <Button className="h-11 w-full bg-gold text-black hover:bg-gold/90">
                  <CheckCircle2 className="mr-2 h-4 w-4" /> Volver al login
                </Button>
              </Link>
            </div>
          )}

          <div className="mt-6 text-center text-sm text-white/70">
            <Link to="/login" className="hover:text-gold">Volver al inicio de sesión</Link>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
