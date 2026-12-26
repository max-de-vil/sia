import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Loader2, KeyRound, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { LOGO_WHITE } from "@/lib/brand";
import { requestPasswordReset } from "@/services/authService";
import AuthVideoBackground from "@/components/AuthVideoBackground";

export default function RecoverPage() {
  const [step, setStep] = useState<1 | 2>(1);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);

  async function onValidate(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await requestPasswordReset(code);
      setStep(2);
      toast.success("Solicitud recibida");
    } catch (err: any) {
      toast.error(err?.message || "No se pudo procesar la solicitud");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="sia-auth-page relative min-h-screen overflow-hidden">
      <AuthVideoBackground />
      <div className="relative z-10 mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-4 py-10">
        <img src={LOGO_WHITE} alt="Universidad de Guadalajara y Prepa Tala" className="mb-8 h-20 w-auto opacity-95 sm:h-24 lg:h-28" />
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-dark w-full rounded-3xl p-8 text-white shadow-2xl"
        >
          <div className="flex flex-col items-center text-center mb-6">
            <h1 className="text-2xl font-semibold">Recuperar contraseña</h1>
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
              <Button
                disabled={loading}
                className="h-11 w-full bg-gold text-black hover:bg-gold/90"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Enviar correo"}
              </Button>
            </form>
          )}

          {step === 2 && (
            <div className="space-y-5 text-center">
              <CheckCircle2 className="mx-auto h-14 w-14 text-[color:var(--success)]" />
              <div className="flex items-start gap-2 rounded-lg bg-white/10 p-3 text-sm text-left">
                <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                <span>Si el código existe, enviaremos instrucciones al correo registrado.</span>
              </div>
              <p className="text-sm text-white/70">
                Revisa tu correo institucional y haz click en el enlace para definir una nueva contraseña.
              </p>
              <Link to="/login" className="block">
                <Button className="h-11 w-full bg-gold text-black hover:bg-gold/90">
                  Volver al inicio de sesión
                </Button>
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
