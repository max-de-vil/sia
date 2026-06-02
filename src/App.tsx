import { Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/context/AuthContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { Toaster } from "@/components/ui/sonner";

import Index from "@/routes/index";
import LoginPage from "@/routes/login";
import RecoverPage from "@/routes/recuperar";
import ActivatePage from "@/routes/activar-cuenta";
import AuthCallbackPage from "@/routes/auth.callback";
import ResetPasswordPage from "@/routes/reset-password";

import AlumnoLayout from "@/routes/alumno";
import AlumnoHome from "@/routes/alumno.index";
import CredencialPage from "@/routes/alumno.credencial";
import AlumnoCalendarioPage from "@/routes/alumno.calendario";
import AlumnoMateriasPage from "@/routes/alumno.materias";
import HistorialPage from "@/routes/alumno.historial";
import PerfilPage from "@/routes/alumno.perfil";

import ProfesorLayout from "@/routes/profesor";
import ProfesorHome from "@/routes/profesor.index";
import TeacherCalendar from "@/routes/profesor.calendario";
import Clases from "@/routes/profesor.clases";
import GruposRiesgo from "@/routes/profesor.grupos";
import ManualEdit from "@/routes/profesor.manual";
import ClasePage from "@/routes/profesor.clase.$clave";

import AdminLayout from "@/routes/admin";
import AdminHome from "@/routes/admin.index";
import AdminUsuarios from "@/routes/admin.usuarios";
import AdminCarreras from "@/routes/admin.carreras";
import AdminGrupos from "@/routes/admin.grupos";
import AdminMaterias from "@/routes/admin.materias";
import AdminHorarios from "@/routes/admin.horarios";
import AdminImportar from "@/routes/admin.importar";
import AdminEstadisticas from "@/routes/admin.estadisticas";

import ControlLayout from "@/routes/control";
import ControlHome from "@/routes/control.index";
import ControlAsistencia from "@/routes/control.asistencia";
import ControlAlumnos from "@/routes/control.alumnos";
import ControlMaterias from "@/routes/control.materias";
import ControlRiesgo from "@/routes/control.riesgo";
import ControlEvaluacion from "@/routes/control.evaluacion";
import ControlReportes from "@/routes/control.reportes";

function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold">404</h1>
        <h2 className="mt-4 text-xl font-semibold">Página no encontrada</h2>
        <p className="mt-2 text-sm text-muted-foreground">La ruta solicitada no existe.</p>
        <a href="/" className="mt-6 inline-block rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
          Ir al inicio
        </a>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/recuperar" element={<RecoverPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/activar-cuenta" element={<ActivatePage />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />

          <Route path="/alumno" element={<AlumnoLayout />}>
            <Route index element={<AlumnoHome />} />
            <Route path="credencial" element={<CredencialPage />} />
            <Route path="calendario" element={<AlumnoCalendarioPage />} />
            <Route path="materias" element={<AlumnoMateriasPage />} />
            <Route path="historial" element={<HistorialPage />} />
            <Route path="perfil" element={<PerfilPage />} />
          </Route>

          <Route path="/profesor" element={<ProfesorLayout />}>
            <Route index element={<ProfesorHome />} />
            <Route path="calendario" element={<TeacherCalendar />} />
            <Route path="clases" element={<Clases />} />
            <Route path="grupos" element={<GruposRiesgo />} />
            <Route path="manual" element={<ManualEdit />} />
            <Route path="clase/:clave" element={<ClasePage />} />
          </Route>

          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminHome />} />
            <Route path="usuarios" element={<AdminUsuarios />} />
            <Route path="carreras" element={<AdminCarreras />} />
            <Route path="grupos" element={<AdminGrupos />} />
            <Route path="materias" element={<AdminMaterias />} />
            <Route path="horarios" element={<AdminHorarios />} />
            <Route path="importar" element={<AdminImportar />} />
            <Route path="estadisticas" element={<AdminEstadisticas />} />
          </Route>

          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminHome />} />
            <Route path="usuarios" element={<AdminUsuarios />} />
            <Route path="carreras" element={<AdminCarreras />} />
            <Route path="grupos" element={<AdminGrupos />} />
            <Route path="materias" element={<AdminMaterias />} />
            <Route path="horarios" element={<AdminHorarios />} />
            <Route path="importar" element={<AdminImportar />} />
            <Route path="estadisticas" element={<AdminEstadisticas />} />
          </Route>

          <Route path="/control" element={<ControlLayout />}>
            <Route index element={<ControlHome />} />
            <Route path="asistencia" element={<ControlAsistencia />} />
            <Route path="alumnos" element={<ControlAlumnos />} />
            <Route path="materias" element={<ControlMaterias />} />
            <Route path="riesgo" element={<ControlRiesgo />} />
            <Route path="evaluacion" element={<ControlEvaluacion />} />
            <Route path="reportes" element={<ControlReportes />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
        <Toaster richColors position="top-right" />
      </AuthProvider>
    </ThemeProvider>
  );
}
