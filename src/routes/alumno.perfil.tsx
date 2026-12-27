import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { getStudent } from "@/services/studentService";
import { LogOut, GraduationCap, Users, UserRound, Mail, Hash, Phone, ShieldCheck } from "lucide-react";

export default function PerfilPage() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  if (!user) return null;
  const s = getStudent(user.code);
  if (!s) return <div className="mx-auto max-w-4xl py-10 text-slate-300">No se encontró la información del alumno.</div>;

  const fullName = `${s.nombre} ${s.apellido_paterno} ${s.apellido_materno}`;
  const closeSession = () => { logout(); nav("/login"); };

  return (
    <section className="student-profile-page mx-auto w-full max-w-5xl space-y-7">
      <header className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-300">Cuenta del estudiante</p>
        <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">Mi perfil</h2>
        <p className="text-sm text-slate-300">Consulta tu información personal, académica y los datos de contacto de tu tutor.</p>
      </header>

      <div className="student-profile-panel rounded-2xl border p-5 sm:p-7">
        <div className="flex items-center gap-4 border-b border-white/10 pb-5">
          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500 to-cyan-500 text-xl font-bold text-white shadow-lg shadow-indigo-950/40">
            {s.nombre?.charAt(0) || "A"}
          </div>
          <div className="min-w-0">
            <h3 className="text-lg font-bold text-white sm:text-xl">{fullName}</h3>
            <p className="mt-1 text-sm text-slate-300">Código: <span className="font-mono text-cyan-200">{s.codigo}</span></p>
          </div>
        </div>

        <div className="grid gap-7 pt-6 md:grid-cols-2">
          <section>
            <div className="mb-4 flex items-center gap-2 text-cyan-200">
              <GraduationCap className="h-5 w-5" />
              <h4 className="font-bold">Información académica</h4>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Info icon={<Hash />} label="Grado" value={s.grado == null ? "No registrado" : String(s.grado)} />
              <Info icon={<Users />} label="Grupo" value={s.grupo || "No registrado"} />
              <Info icon={<GraduationCap />} label="Turno" value={s.turno || "No registrado"} />
              <Info icon={<ShieldCheck />} label="Estatus" value={s.estatus || "No registrado"} />
              <Info icon={<Mail />} label="Correo institucional" value={s.correo || user.email || "No registrado"} wide />
            </div>
          </section>

          <section>
            <div className="mb-4 flex items-center gap-2 text-cyan-200">
              <UserRound className="h-5 w-5" />
              <h4 className="font-bold">Datos del tutor</h4>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Info label="Nombre del tutor" value={s.tutor_nombre || "No registrado"} wide />
              <Info label="Parentesco" value={s.tutor_parentesco || "No registrado"} />
              <Info icon={<Phone />} label="Teléfono" value={s.tutor_telefono || "No registrado"} wide />
            </div>
            <p className="mt-4 text-xs leading-relaxed text-slate-400">Si alguno de estos datos es incorrecto, solicita su actualización en Control Escolar.</p>
          </section>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#111f43] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <h3 className="font-bold text-white">Cerrar sesión</h3>
          <p className="mt-1 text-sm text-slate-300">Finaliza tu sesión de forma segura en este dispositivo.</p>
        </div>
        <button onClick={closeSession} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-red-400/40 bg-red-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-red-950/30 transition hover:bg-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300">
          <LogOut className="h-4 w-4" /> Cerrar sesión
        </button>
      </div>
    </section>
  );
}

function Info({ label, value, icon, wide = false }: { label: string; value: string; icon?: React.ReactNode; wide?: boolean }) {
  return (
    <div className={`min-w-0 rounded-xl border border-white/10 bg-[#1a2b55] p-3.5 ${wide ? "sm:col-span-2" : ""}`}>
      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.13em] text-slate-400">
        {icon && <span className="text-cyan-300 [&>svg]:h-3.5 [&>svg]:w-3.5">{icon}</span>}
        {label}
      </div>
      <p className="mt-1.5 break-words text-sm font-semibold text-white">{value}</p>
    </div>
  );
}
