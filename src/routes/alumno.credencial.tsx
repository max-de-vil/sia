import { useState } from "react";

import { QRCodeSVG } from "qrcode.react";
import Barcode from "react-barcode";
import { Sun } from "lucide-react";
import { motion } from "framer-motion";
import { useAuth } from "@/context/AuthContext";
import { getStudent } from "@/services/studentService";
import { LOGO_COLOR } from "@/lib/brand";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function CredencialPage() {
  const { user } = useAuth();
  const [bright, setBright] = useState(false);

  if (!user) return null;
  const s = getStudent(user.code);
  if (!s) return <p>Alumno no encontrado.</p>;

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-[420px_1fr]">
        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}>
          <Card className="overflow-hidden p-0 shadow-2xl border-0 bg-gradient-to-br from-[color:var(--primary)] to-black text-white">
            <div className="flex flex-col items-center gap-2 px-5 pt-6 pb-5 border-b border-white/10">
              <img src={LOGO_COLOR} alt="Universidad" className="h-12 brightness-0 invert" />
              <span className="text-[10px] font-semibold tracking-[0.25em] text-gold">CREDENCIAL DIGITAL</span>
            </div>
            <div className="p-5">
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gold text-2xl font-bold text-[color:var(--gold-foreground)]">
                  {s.nombre.charAt(0)}
                </div>
                <div className="min-w-0">
                  <p className="text-lg font-semibold leading-tight truncate">{s.nombre} {s.apellido_paterno} {s.apellido_materno}</p>
                  <p className="text-xs text-white/60 mt-0.5">{s.carrera} · Sem {s.grado} · Grupo {s.grupo}</p>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 text-xs">
                <Field k="Código" v={s.codigo} />
                <Field k="Turno" v={s.turno} />
                <Field k="Estatus" v={s.estatus} />
                <Field k="Correo" v={s.correo} />
              </div>

              <div className="mt-5 flex justify-center">
                <div className="inline-flex flex-col items-center rounded-2xl bg-white px-4 py-4">
                  <QRCodeSVG value={s.codigo} size={160} level="H" includeMargin={false} />
                  <p className="mt-2 text-[11px] font-mono text-black tracking-wider">{s.codigo}</p>
                </div>
              </div>

              <div className="mt-3 flex justify-center">
                <div className="inline-flex rounded-2xl bg-white px-3 py-2">
                  <Barcode value={s.codigo} format="CODE128" height={56} fontSize={12} margin={0} displayValue />
                </div>
              </div>
            </div>
            <div className="border-t border-white/10 p-3 text-center text-[10px] uppercase tracking-widest text-white/40">
              Universidad — Documento institucional
            </div>
          </Card>

          <Button onClick={() => setBright(true)} className="mt-4 h-11 w-full bg-gold text-black hover:bg-gold/90">
            <Sun className="mr-2 h-4 w-4" /> Modo brillo máximo
          </Button>
        </motion.div>

        <Card className="p-6">
          <h3 className="text-lg font-semibold">Acerca de tu credencial digital</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Presenta este código al profesor durante el pase de lista. El sistema lo identifica de forma instantánea mediante <b>código QR</b> o <b>código de barras</b>. Tu credencial contiene únicamente tu código institucional.
          </p>
          <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
            <li>• Activa el modo brillo máximo para mejor lectura.</li>
            <li>• Mantén el código a 15–20 cm del escáner.</li>
            <li>• En caso de pérdida o suplantación, reporta a coordinación.</li>
          </ul>
        </Card>
      </div>

      {bright && (
        <button
          onClick={() => setBright(false)}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-white"
          aria-label="Salir de modo brillo"
        >
          <div className="text-center">
            <div className="rounded-3xl bg-white p-6">
              <QRCodeSVG value={s.codigo} size={300} level="H" includeMargin={false} />
              <p className="mt-4 font-mono text-lg text-black">{s.codigo}</p>
              <p className="mt-1 text-xs text-black/60">{s.nombre} {s.apellido_paterno}</p>
            </div>
            <p className="mt-6 text-sm text-black/50">Toca para salir</p>
          </div>
        </button>
      )}
    </>
  );
}

function Field({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <p className="text-white/40 uppercase text-[10px] tracking-wider">{k}</p>
      <p className="font-medium truncate">{v}</p>
    </div>
  );
}
