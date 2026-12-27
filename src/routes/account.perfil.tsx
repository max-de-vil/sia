import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { LogOut, Mail, Hash, UserRound } from "lucide-react";

export default function AccountProfilePage() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  if (!user) return null;
  const closeSession = () => { logout(); nav("/login"); };
  return (
    <section className="student-profile-page mx-auto w-full max-w-4xl space-y-7">
      <header className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-300">Cuenta institucional</p>
        <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">Mi perfil</h2>
        <p className="text-sm text-slate-300">Información de tu cuenta y acceso al sistema.</p>
      </header>
      <div className="student-profile-panel rounded-2xl border p-5 sm:p-7">
        <div className="flex items-center gap-4 border-b border-white/10 pb-5">
          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500 to-cyan-500 text-xl font-bold text-white">{user.name?.charAt(0) || "U"}</div>
          <div className="min-w-0"><h3 className="text-lg font-bold text-white sm:text-xl">{user.name}</h3><p className="mt-1 text-sm text-slate-300">Perfil de {user.role}</p></div>
        </div>
        <div className="grid gap-3 pt-6 sm:grid-cols-2">
          <Info icon={<UserRound />} label="Nombre" value={user.name} />
          <Info icon={<Hash />} label="Código" value={user.code || "No registrado"} />
          <Info icon={<Mail />} label="Correo" value={user.email || "No registrado"} wide />
        </div>
      </div>
      <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#111f43] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div><h3 className="font-bold text-white">Cerrar sesión</h3><p className="mt-1 text-sm text-slate-300">Finaliza tu sesión de forma segura en este dispositivo.</p></div>
        <button onClick={closeSession} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-red-400/40 bg-red-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-red-950/30 transition hover:bg-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300"><LogOut className="h-4 w-4" /> Cerrar sesión</button>
      </div>
    </section>
  );
}
function Info({ label, value, icon, wide = false }: { label: string; value: string; icon?: React.ReactNode; wide?: boolean }) {
  return <div className={`min-w-0 rounded-xl border border-white/10 bg-[#1a2b55] p-3.5 ${wide ? "sm:col-span-2" : ""}`}><div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.13em] text-slate-400">{icon && <span className="text-cyan-300 [&>svg]:h-3.5 [&>svg]:w-3.5">{icon}</span>}{label}</div><p className="mt-1.5 break-words text-sm font-semibold text-white">{value}</p></div>;
}
