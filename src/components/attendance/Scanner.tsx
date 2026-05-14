import { useEffect, useRef, useState } from "react";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";
import { Camera, CameraOff } from "lucide-react";

interface Props {
  onScan: (code: string) => void;
  active?: boolean;
}

export function Scanner({ onScan, active = true }: Props) {
  const containerId = "qr-reader-container";
  const ref = useRef<Html5Qrcode | null>(null);
  const lastScanRef = useRef<{ code: string; t: number }>({ code: "", t: 0 });
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;

    async function start() {
      try {
        setError(null);
        const html5 = new Html5Qrcode(containerId, {
          formatsToSupport: [
            Html5QrcodeSupportedFormats.QR_CODE,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.CODE_39,
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
          ],
          verbose: false,
        });
        ref.current = html5;
        await html5.start(
          { facingMode: "environment" },
          { fps: 12, qrbox: { width: 260, height: 260 }, aspectRatio: 1.333 },
          (decoded) => {
            const now = Date.now();
            if (decoded === lastScanRef.current.code && now - lastScanRef.current.t < 1500) return;
            lastScanRef.current = { code: decoded, t: now };
            onScan(decoded.trim());
          },
          () => {/* ignore decode errors */},
        );
        if (!cancelled) setRunning(true);
      } catch (e: any) {
        setError(e?.message || "No se pudo acceder a la cámara");
      }
    }
    start();

    return () => {
      cancelled = true;
      const inst = ref.current;
      if (inst) {
        inst.stop().catch(() => {}).finally(() => inst.clear());
      }
      setRunning(false);
    };
  }, [active, onScan]);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-border bg-black">
      <div id={containerId} className="aspect-[4/3] w-full" />
      {/* Overlay frame */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="relative h-[260px] w-[260px] max-w-[80%] max-h-[60%]">
          <div className="absolute -left-1 -top-1 h-8 w-8 border-l-2 border-t-2 border-gold rounded-tl-md" />
          <div className="absolute -right-1 -top-1 h-8 w-8 border-r-2 border-t-2 border-gold rounded-tr-md" />
          <div className="absolute -left-1 -bottom-1 h-8 w-8 border-l-2 border-b-2 border-gold rounded-bl-md" />
          <div className="absolute -right-1 -bottom-1 h-8 w-8 border-r-2 border-b-2 border-gold rounded-br-md" />
          <div className="absolute inset-x-0 top-0 h-0.5 bg-gold/80 scan-line shadow-[0_0_8px_var(--gold)]" />
        </div>
      </div>
      <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-xs text-white backdrop-blur">
        {running ? <Camera className="h-3 w-3 text-[color:var(--success)]" /> : <CameraOff className="h-3 w-3" />}
        <span>{running ? "Cámara activa" : "Iniciando…"}</span>
      </div>
      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/85 p-4 text-center text-sm text-white">
          {error}
        </div>
      )}
    </div>
  );
}
