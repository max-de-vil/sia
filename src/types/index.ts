export type Role = "alumno" | "profesor" | "admin" | "control";

export type AttendanceStatus = "asistencia" | "falta" | "justificada";

export interface SessionUser {
  code: string;
  role: Role;
  name: string;
  email?: string;
}

export interface Carrera {
  clave: string;
  nombre: string;
  coordinador: string;
  departamento: string;
}

export interface Grupo {
  grupo: string;
  carrera: string;
  semestre: number;
  turno: "matutino" | "vespertino";
}

export interface Student {
  codigo: string;
  nombre: string;
  apellido_paterno: string;
  apellido_materno: string;
  correo: string;
  carrera: string;
  grado: number;
  grupo: string;
  turno: "matutino" | "vespertino";
  estatus: "activo" | "baja";
  password?: string;
  activated?: boolean;
  tutor_nombre?: string | null;
  tutor_parentesco?: string | null;
  tutor_telefono?: string | null;
}

export interface Teacher {
  codigo: string;
  nombre: string;
  apellido_paterno: string;
  apellido_materno: string;
  correo: string;
  departamento: string;
  estatus: "activo" | "baja";
  password?: string;
  activated?: boolean;
}

export interface Admin {
  codigo: string;
  nombre: string;
  correo: string;
  password?: string;
}

export interface Subject {
  clave_materia: string;
  nombre: string;
  carrera: string;
  semestre: number;
  grupo: string;
  profesor_codigo: string;
  aula: string;
}

export interface Schedule {
  materia_clave: string;
  dia: "lunes" | "martes" | "miércoles" | "jueves" | "viernes" | "sábado";
  hora_inicio: string;
  hora_fin: string;
  aula: string;
}

export interface Enrollment {
  alumno_codigo: string;
  materia_clave: string;
}

export interface AttendanceRecord {
  id: string;
  alumno_codigo: string;
  materia_clave: string;
  fecha: string; // ISO date
  estado: AttendanceStatus;
  registrado_por: string;
}
