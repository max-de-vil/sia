import type {
  Admin,
  AttendanceRecord,
  Carrera,
  Enrollment,
  Grupo,
  Schedule,
  Student,
  Subject,
  Teacher,
} from "@/types";

export const carreras: Carrera[] = [
  { clave: "ISC", nombre: "Ingeniería en Sistemas Computacionales", coordinador: "Dra. Elena Pérez", departamento: "Sistemas" },
  { clave: "IIN", nombre: "Ingeniería Industrial", coordinador: "M.C. Jorge Salinas", departamento: "Industrial" },
  { clave: "LAE", nombre: "Lic. en Administración de Empresas", coordinador: "Dr. Iván Cortés", departamento: "Económico-Admin." },
];

export const grupos: Grupo[] = [
  { grupo: "A", carrera: "ISC", semestre: 3, turno: "matutino" },
  { grupo: "B", carrera: "ISC", semestre: 3, turno: "vespertino" },
  { grupo: "A", carrera: "IIN", semestre: 5, turno: "matutino" },
  { grupo: "A", carrera: "LAE", semestre: 1, turno: "matutino" },
];

export const teachers: Teacher[] = [
  { codigo: "P201", nombre: "Carlos", apellido_paterno: "Mendoza", apellido_materno: "Vega", correo: "cmendoza@uni.edu", departamento: "Sistemas", estatus: "activo", password: "123456", activated: true },
  { codigo: "P202", nombre: "Sofía", apellido_paterno: "Hernández", apellido_materno: "Luna", correo: "shernandez@uni.edu", departamento: "Sistemas", estatus: "activo", password: "123456", activated: true },
  { codigo: "P203", nombre: "Ricardo", apellido_paterno: "Domínguez", apellido_materno: "Ríos", correo: "rdominguez@uni.edu", departamento: "Industrial", estatus: "activo", password: "123456", activated: true },
];

export const students: Student[] = [
  { codigo: "A1001", nombre: "María", apellido_paterno: "González", apellido_materno: "López", correo: "maria.gonzalez@uni.edu", carrera: "ISC", grado: 3, grupo: "A", turno: "matutino", estatus: "activo", password: "123456", activated: true },
  { codigo: "A1002", nombre: "Diego", apellido_paterno: "Ortiz", apellido_materno: "Cruz", correo: "diego.ortiz@uni.edu", carrera: "ISC", grado: 3, grupo: "A", turno: "matutino", estatus: "activo", password: "123456", activated: true },
  { codigo: "A1003", nombre: "Valentina", apellido_paterno: "Reyes", apellido_materno: "Mora", correo: "valentina.reyes@uni.edu", carrera: "ISC", grado: 3, grupo: "A", turno: "matutino", estatus: "activo", password: "123456", activated: true },
  { codigo: "A1004", nombre: "Andrés", apellido_paterno: "Castro", apellido_materno: "Núñez", correo: "andres.castro@uni.edu", carrera: "ISC", grado: 3, grupo: "A", turno: "matutino", estatus: "activo", password: "123456", activated: true },
  { codigo: "A1005", nombre: "Camila", apellido_paterno: "Vargas", apellido_materno: "Herrera", correo: "camila.vargas@uni.edu", carrera: "ISC", grado: 3, grupo: "A", turno: "matutino", estatus: "activo", password: "123456", activated: true },
  { codigo: "A1006", nombre: "Luis", apellido_paterno: "Jiménez", apellido_materno: "Soto", correo: "luis.jimenez@uni.edu", carrera: "IIN", grado: 5, grupo: "A", turno: "matutino", estatus: "activo", password: "123456", activated: true },
  { codigo: "A1007", nombre: "Renata", apellido_paterno: "Flores", apellido_materno: "Aguilar", correo: "renata.flores@uni.edu", carrera: "LAE", grado: 1, grupo: "A", turno: "matutino", estatus: "activo", password: "123456", activated: true },
  { codigo: "A1008", nombre: "Miguel", apellido_paterno: "Salas", apellido_materno: "Ortega", correo: "miguel.salas@uni.edu", carrera: "ISC", grado: 3, grupo: "A", turno: "matutino", estatus: "activo", password: "123456", activated: true },
];

export const subjects: Subject[] = [
  { clave_materia: "MAT-301", nombre: "Estructuras de Datos", carrera: "ISC", semestre: 3, grupo: "A", profesor_codigo: "P201", aula: "B-204" },
  { clave_materia: "MAT-302", nombre: "Bases de Datos", carrera: "ISC", semestre: 3, grupo: "A", profesor_codigo: "P202", aula: "B-205" },
  { clave_materia: "MAT-303", nombre: "Sistemas Operativos", carrera: "ISC", semestre: 3, grupo: "A", profesor_codigo: "P201", aula: "B-206" },
  { clave_materia: "MAT-304", nombre: "Redes de Computadoras", carrera: "ISC", semestre: 3, grupo: "A", profesor_codigo: "P202", aula: "Lab-1" },
  { clave_materia: "MAT-305", nombre: "Ingeniería de Software", carrera: "ISC", semestre: 3, grupo: "A", profesor_codigo: "P201", aula: "B-207" },
  { clave_materia: "IND-501", nombre: "Investigación de Operaciones", carrera: "IIN", semestre: 5, grupo: "A", profesor_codigo: "P203", aula: "C-101" },
];

export const schedules: Schedule[] = [
  { materia_clave: "MAT-301", dia: "lunes", hora_inicio: "08:00", hora_fin: "10:00", aula: "B-204" },
  { materia_clave: "MAT-302", dia: "lunes", hora_inicio: "10:00", hora_fin: "12:00", aula: "B-205" },
  { materia_clave: "MAT-303", dia: "martes", hora_inicio: "08:00", hora_fin: "10:00", aula: "B-206" },
  { materia_clave: "MAT-304", dia: "martes", hora_inicio: "10:00", hora_fin: "12:00", aula: "Lab-1" },
  { materia_clave: "MAT-305", dia: "miércoles", hora_inicio: "08:00", hora_fin: "10:00", aula: "B-207" },
  { materia_clave: "MAT-301", dia: "miércoles", hora_inicio: "10:00", hora_fin: "12:00", aula: "B-204" },
  { materia_clave: "MAT-302", dia: "jueves", hora_inicio: "08:00", hora_fin: "10:00", aula: "B-205" },
  { materia_clave: "MAT-304", dia: "jueves", hora_inicio: "10:00", hora_fin: "12:00", aula: "Lab-1" },
  { materia_clave: "MAT-305", dia: "viernes", hora_inicio: "08:00", hora_fin: "10:00", aula: "B-207" },
  { materia_clave: "IND-501", dia: "lunes", hora_inicio: "09:00", hora_fin: "11:00", aula: "C-101" },
];

export const enrollments: Enrollment[] = [
  ...["MAT-301", "MAT-302", "MAT-303", "MAT-304", "MAT-305"].flatMap((m) =>
    ["A1001", "A1002", "A1003", "A1004", "A1005", "A1008"].map((a) => ({ alumno_codigo: a, materia_clave: m })),
  ),
  { alumno_codigo: "A1006", materia_clave: "IND-501" },
];

// Generate mock attendance over last 30 days
function genAttendance(): AttendanceRecord[] {
  const out: AttendanceRecord[] = [];
  const now = new Date();
  let id = 1;
  for (let d = 30; d >= 1; d--) {
    const date = new Date(now);
    date.setDate(now.getDate() - d);
    const iso = date.toISOString().slice(0, 10);
    for (const e of enrollments) {
      // ~85% asistencia
      const r = Math.random();
      const estado: AttendanceRecord["estado"] = r < 0.82 ? "asistencia" : r < 0.92 ? "falta" : "justificada";
      out.push({
        id: `at-${id++}`,
        alumno_codigo: e.alumno_codigo,
        materia_clave: e.materia_clave,
        fecha: iso,
        estado,
        registrado_por: "P201",
      });
    }
  }
  return out;
}

export const attendance: AttendanceRecord[] = genAttendance();

export const admins: Admin[] = [
  { codigo: "ADMIN", nombre: "Administrador General", correo: "admin@uni.edu", password: "admin123" },
];
