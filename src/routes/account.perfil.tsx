import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { db, useDbVersion } from "@/lib/dataStore";
import { listMySubjects } from "@/services/teacherService";
import {
  BookOpen,
  Briefcase,
  CalendarDays,
  GraduationCap,
  Hash,
  LogOut,
  Mail,
  ShieldCheck,
  UserRound,
  Users,
} from "lucide-react";

/** Perfil del profesor y del administrador, con la misma estructura que el perfil del alumno. */
export default function AccountProfilePage() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  useDbVersion();
  if (!user) return null;

  const closeSession = () => {
    logout();
    nav("/login");
  };
  const isTeacher = user.role === "profesor";
  const teacher = isTeacher
    ? db().teachers.find((t) => t.codigo.toUpperCase() === user.code.toUpperCase())
    : undefined;
  const fullName = teacher
    ? [teacher.nombre, teacher.apellido_paterno, teacher.apellido_materno].filter(Boolean).join(" ")
    : user.name;

  return (
    <section className="student-profile-page mx-auto w-full max-w-5xl space-y-7">
      <header className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-300">
          {isTeacher ? "Cuenta del profesor" : "Cuenta de administración"}
        </p>
        <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">Mi perfil</h2>
        <p className="text-sm text-slate-300">
          {isTeacher
            ? "Consulta tu información personal, laboral y tu carga académica."
            : "Consulta la información de tu cuenta y el resumen del sistema."}
        </p>
      </header>

      <div className="student-profile-panel rounded-2xl border p-5 sm:p-7">
        <div className="flex items-center gap-4 border-b border-white/10 pb-5">
          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500 to-cyan-500 text-xl font-bold text-white shadow-lg shadow-indigo-950/40">
            {fullName?.charAt(0) || "U"}
          </div>
          <div className="min-w-0">
            <h3 className="text-lg font-bold text-white sm:text-xl">{fullName}</h3>
            <p className="mt-1 text-sm text-slate-300">
              Código: <span className="font-mono text-cyan-200">{user.code || "No registrado"}</span>
            </p>
          </div>
        </div>

        {isTeacher ? <TeacherSections code={user.code} email={teacher?.correo || user.email} department={teacher?.departamento} status={teacher?.estatus} /> : <AdminSections email={user.email} />}
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#111f43] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <h3 className="font-bold text-white">Cerrar sesión</h3>
          <p className="mt-1 text-sm text-slate-300">Finaliza tu sesión de forma segura en este dispositivo.</p>
        </div>
        <button
          onClick={closeSession}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-red-400/40 bg-red-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-red-950/30 transition hover:bg-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
        >
          <LogOut className="h-4 w-4" /> Cerrar sesión
        </button>
      </div>
    </section>
  );
}

function TeacherSections({
  code,
  email,
  department,
  status,
}: {
  code: string;
  email?: string;
  department?: string;
  status?: string;
}) {
  const subjects = listMySubjects(code);
  const subjectCodes = new Set(subjects.map((s) => s.clave_materia));
  const students = new Set(
    db()
      .enrollments.filter((e) => subjectCodes.has(e.materia_clave))
      .map((e) => e.alumno_codigo),
  );
  const groups = Array.from(new Set(subjects.map((s) => `${s.semestre}° ${s.grupo}`))).sort();

  return (
    <div className="grid gap-7 pt-6 md:grid-cols-2">
      <section>
        <SectionTitle icon={<Briefcase className="h-5 w-5" />} title="Información laboral" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Info icon={<UserRound />} label="Rol" value="Profesor" />
          <Info icon={<ShieldCheck />} label="Estatus" value={formatStatus(status)} />
          <Info icon={<Briefcase />} label="Departamento" value={department || "No registrado"} wide />
          <Info icon={<Mail />} label="Correo institucional" value={email || "No registrado"} wide />
        </div>
      </section>

      <section>
        <SectionTitle icon={<GraduationCap className="h-5 w-5" />} title="Carga académica" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Info icon={<BookOpen />} label="Materias asignadas" value={String(subjects.length)} />
          <Info icon={<Users />} label="Alumnos inscritos" value={String(students.size)} />
          <Info icon={<CalendarDays />} label="Grupos" value={groups.length ? groups.join(", ") : "Sin grupos asignados"} wide />
        </div>
        <p className="mt-4 text-xs leading-relaxed text-slate-400">
          Si alguno de estos datos es incorrecto, solicita su actualización en Control Escolar.
        </p>
      </section>
    </div>
  );
}

function AdminSections({ email }: { email?: string }) {
  const data = db();
  return (
    <div className="grid gap-7 pt-6 md:grid-cols-2">
      <section>
        <SectionTitle icon={<ShieldCheck className="h-5 w-5" />} title="Información de la cuenta" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Info icon={<UserRound />} label="Rol" value="Administrador" />
          <Info icon={<ShieldCheck />} label="Acceso" value="Administración completa" />
          <Info icon={<Mail />} label="Correo institucional" value={email || "No registrado"} wide />
        </div>
      </section>

      <section>
        <SectionTitle icon={<Hash className="h-5 w-5" />} title="Resumen del sistema" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Info icon={<GraduationCap />} label="Alumnos registrados" value={String(data.students.length)} />
          <Info icon={<UserRound />} label="Profesores registrados" value={String(data.teachers.length)} />
          <Info icon={<BookOpen />} label="Materias" value={String(data.subjects.length)} />
          <Info icon={<Users />} label="Grupos" value={String(data.grupos.length)} />
        </div>
        <p className="mt-4 text-xs leading-relaxed text-slate-400">
          Los usuarios, grupos y horarios se administran desde sus apartados del menú.
        </p>
      </section>
    </div>
  );
}

function formatStatus(status?: string) {
  if (!status) return "No registrado";
  return status.charAt(0).toUpperCase() + status.slice(1).toLowerCase();
}

function SectionTitle({ icon, title }: { icon: ReactNode; title: string }) {
  return (
    <div className="mb-4 flex items-center gap-2 text-cyan-200">
      {icon}
      <h4 className="font-bold">{title}</h4>
    </div>
  );
}

function Info({ label, value, icon, wide = false }: { label: string; value: string; icon?: ReactNode; wide?: boolean }) {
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
