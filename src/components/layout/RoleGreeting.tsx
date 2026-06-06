import { motion } from "framer-motion";
import { useAuth } from "@/context/AuthContext";

const ROLE_LABEL: Record<string, string> = {
  alumno: "ALUMNO",
  profesor: "PROFESOR",
  control: "CONTROL ESCOLAR",
  admin: "ADMINISTRADOR",
};

interface Props {
  /** Si se omite, usa el rol del usuario autenticado */
  role?: string;
  /** Subtítulo opcional (p.ej. "Resumen institucional") en lugar del saludo */
  subtitle?: string;
}

/**
 * Encabezado institucional reutilizable:
 *  - Badge superior con el ROL (mayúsculas, peso 700, letter spacing, azul institucional)
 *  - Saludo: ¡Hola, {primerNombre}! 👋
 */
export function RoleGreeting({ role, subtitle }: Props) {
  const { user } = useAuth();
  const resolvedRole = role ?? user?.role ?? "";
  const label = ROLE_LABEL[resolvedRole] ?? resolvedRole.toUpperCase();
  const firstName = user?.name?.trim().split(/\s+/)[0] ?? "";

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-2">
      <span className="role-badge">{label}</span>
      <h2 className="text-3xl font-bold tracking-tight">
        {subtitle ?? <>¡Hola, {firstName}! <span aria-hidden>👋</span></>}
      </h2>
    </motion.div>
  );
}

export default RoleGreeting;
