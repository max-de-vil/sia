import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, Check, Minus, X } from "lucide-react";
import type { AttendanceStatus } from "@/types";

type Status = AttendanceStatus | undefined;

interface Props {
  status: Status;
  onClick?: () => void;
  editable?: boolean;
  size?: "sm" | "md";
}

const META: Record<string, { label: string; color: string; Icon: any }> = {
  asistencia: { label: "Presente", color: "text-[color:var(--success)]", Icon: Check },
  falta: { label: "Falta", color: "text-[color:var(--danger)]", Icon: X },
  justificada: { label: "Justificada", color: "text-gold", Icon: AlertTriangle },
  none: { label: "Sin registro", color: "text-muted-foreground", Icon: Minus },
};

export function AttendanceStatusCell({ status, onClick, editable = false, size = "md" }: Props) {
  const key = status ?? "none";
  const { label, color, Icon } = META[key];
  const dim = size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4";

  const content = (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={key}
        initial={{ opacity: 0, scale: 0.6 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.6 }}
        transition={{ type: "spring", stiffness: 520, damping: 22, mass: 0.6 }}
        className={`inline-flex items-center justify-center ${color}`}
      >
        <Icon className={dim} aria-label={label} />
      </motion.span>
    </AnimatePresence>
  );

  if (!editable) return content;
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className="inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors hover:bg-muted/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/60 cursor-pointer"
    >
      {content}
    </button>
  );
}

/** Cycle: presente → falta → justificada → presente */
export function nextStatus(s: Status): AttendanceStatus {
  if (s === "asistencia") return "falta";
  if (s === "falta") return "justificada";
  if (s === "justificada") return "asistencia";
  return "asistencia";
}
