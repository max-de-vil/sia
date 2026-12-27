# SIA — Sistema Integral de Asistencia

**Preparatoria Regional de Tala**
Plataforma académica para registro, control y análisis de asistencia escolar.

---

## 1. Propósito general

SIA (Sistema Integral de Asistencia) es una aplicación web institucional construida para gestionar de forma unificada la asistencia académica de alumnos, profesores, control escolar y administración. El sistema centraliza:

- La identidad institucional de cada usuario (código único + correo).
- La estructura académica (carreras, grupos, materias, horarios).
- El registro diario de asistencia por materia, vía escaneo QR o captura manual.
- La visualización de métricas individuales, grupales e institucionales.
- La gestión administrativa (alta masiva por CSV, edición de catálogos, reportes).

El sistema está diseñado para ser **fuente única de verdad** sobre la asistencia y para reemplazar procesos paralelos en hojas de cálculo o registros físicos.

---

## 2. Roles y responsabilidades

El sistema reconoce **cuatro roles**, cada uno con su propio dashboard, sidebar y permisos.

| Rol            | Identificador interno | Responsabilidades principales                                                                                                                |
| -------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **Alumno**     | `student`             | Consultar credencial digital (QR), revisar materias inscritas, calendario de clases, historial de asistencia y porcentaje global/por materia. |
| **Profesor**   | `teacher`             | Ver sus clases asignadas, abrir sesión de pase de lista (QR scanner o captura manual), revisar grupos en riesgo, calendario semanal.          |
| **Control Escolar** | `control_escolar` | Monitorear asistencia institucional, identificar alumnos en riesgo, emitir reportes, validar evaluaciones, supervisar materias y grupos.       |
| **Administrador** | `admin`             | Gestión completa de catálogos: usuarios, carreras, grupos, materias, horarios. Carga masiva CSV. Estadísticas globales del sistema.            |

Cada rol tiene una ruta raíz (`/alumno`, `/profesor`, `/control`, `/admin`) y un layout dedicado (`AppShell`) que define su navegación.

---

## 3. Flujo completo de trabajo

### 3.1 Alta de usuarios (admin)

El administrador da de alta a un usuario por dos vías:

1. **Manual** desde `/admin/usuarios` — formulario con código institucional, correo, nombre completo y rol.
2. **Masiva** desde `/admin/importar` — carga de CSV (plantillas en `src/utils/csvTemplates.ts`) para alumnos, profesores, carreras, grupos, materias y horarios.

Ambas vías llaman a funciones RPC server-side (`upsert_student`, `upsert_teacher`, etc.) que crean el registro en `profiles` y la fila específica en `students` o `teachers`. En este punto el usuario existe en la base de datos **pero todavía no tiene cuenta de Supabase Auth** (`auth_user_id` es `null`).

### 3.2 Activación de cuenta

El usuario nuevo entra a `/activar-cuenta` e ingresa su **código institucional + correo**. El backend valida que ambos coincidan con un `profile` existente y envía un **magic link** (OTP) al correo registrado.

Al hacer clic en el correo, el usuario aterriza en `/auth/callback?flow=activate` con una sesión Supabase Auth activa. Ahí define su **contraseña definitiva** (`completeActivation`), lo cual:

1. Ejecuta `supabase.auth.updateUser({ password })`.
2. Llama a `link_profile_to_auth(code, email)` que asocia `profiles.auth_user_id` con el usuario Auth recién creado.

A partir de ese momento la cuenta queda activada y el usuario puede ingresar con código + contraseña.

### 3.3 Registro de alumnos

El alta de un alumno crea automáticamente:

- Una fila en `profiles` (rol `student`).
- Una fila en `students` con su `career_id`, `group_id`, `semestre`, `turno`.
- Su matrícula institucional como `profiles.code` (login).

La inscripción a materias (`enrollments`) se realiza por separado, ya sea desde administración o vía importación CSV.

### 3.4 Relación alumno ↔ usuario

`students.profile_id` es **único** y referencia 1:1 a `profiles.id`. La cadena completa de identidad es:

```text
auth.users.id ──► profiles.auth_user_id
                  profiles.id ──► students.profile_id (o teachers.profile_id)
```

El campo `profiles.code` (matrícula o clave de empleado) es la **clave de negocio** usada en toda la UI; los `uuid` son internos.

### 3.5 Registro de asistencia

El profesor entra a `/profesor/clase/:clave` y abre una sesión de pase de lista. Dispone de dos métodos:

1. **Scanner QR** (`src/components/attendance/Scanner.tsx`) — el alumno muestra su credencial digital (`/alumno/credencial`) generada con `qrcode.react`. La cámara lee el código, se valida la inscripción y se inserta el registro.
2. **Captura manual** (`/profesor/manual`) — el profesor marca presente/ausente/justificado por alumno.

Cada registro inserta una fila en `attendances` con `student_id`, `subject_id`, `attendance_date`, `status` y `registered_by` (el `teacher_id` que lo capturó). La restricción `unique(student_id, subject_id, attendance_date)` evita duplicados por día.

### 3.6 Visualización de asistencia

| Rol           | Pantalla                                | Qué muestra                                                                                  |
| ------------- | --------------------------------------- | -------------------------------------------------------------------------------------------- |
| Alumno        | `/alumno`, `/alumno/historial`          | Porcentaje global, por materia, historial cronológico, estado por día.                       |
| Profesor      | `/profesor/clases`, `/profesor/grupos`  | Lista de alumnos inscritos por materia, % de asistencia, alumnos en riesgo (`< 80%`).        |
| Control Escolar | `/control/asistencia`, `/control/riesgo` | Vista institucional con filtros por carrera, grupo, turno y rango de fechas. Reportes exportables. |
| Administrador | `/admin/estadisticas`                   | Totales agregados: alumnos, profesores, materias, registros de asistencia.                   |

Las reglas de cálculo viven en `src/utils/attendanceRules.ts` (`pct`, umbrales de riesgo, etc.).

---

## 4. Estructura de la base de datos

Esquema en `supabase/schema.sql`. Todas las tablas viven en el schema `public`.

### 4.1 Tablas principales

| Tabla         | Propósito                                                                 | Campos relevantes                                                                                  |
| ------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `profiles`    | Identidad institucional unificada (alumno, profesor, admin, control).     | `id`, `code` (matrícula), `email`, `role`, `first_name`, `last_name_paternal`, `auth_user_id`.     |
| `careers`     | Catálogo de carreras / programas educativos.                              | `id`, `code`, `name`, `coordinator`, `department`.                                                 |
| `groups`      | Grupos académicos por carrera + semestre + turno.                         | `id`, `name`, `career_id`, `semester`, `shift` (`morning`/`evening`).                              |
| `students`    | Datos académicos del alumno (vincula a `profiles`).                       | `profile_id`, `career_id`, `group_id`, `semester`, `shift`, `status`.                              |
| `teachers`    | Datos académicos del profesor (vincula a `profiles`).                     | `profile_id`, `department`, `status`.                                                              |
| `subjects`    | Materias / asignaturas.                                                   | `code`, `name`, `career_id`, `semester`, `teacher_id`, `group_id`, `classroom`.                    |
| `schedules`   | Horarios semanales por materia.                                           | `subject_id`, `day_of_week`, `start_time`, `end_time`, `classroom`.                                |
| `enrollments` | Inscripción alumno ↔ materia.                                             | `student_id`, `subject_id` (`unique` compuesto).                                                   |
| `attendances` | Registros individuales de asistencia.                                     | `student_id`, `subject_id`, `attendance_date`, `check_in_time`, `status`, `registered_by`.         |

### 4.2 Enums

- `role_enum`: `admin`, `teacher`, `student` (en backend; en frontend se mapea a `admin`, `profesor`, `alumno`, `control`).
- `attendance_status_enum`: `present`, `absent`, `justified`.
- `shift_enum`: `morning`, `evening`.
- `day_of_week_enum`: `monday`…`saturday`.

### 4.3 Relaciones (resumen)

```text
profiles 1───1 students ──┐
profiles 1───1 teachers ──┤
                          ├──► subjects ──► schedules
careers 1──N groups       │       │
careers 1──N students     │       └──► enrollments ◄── students
careers 1──N subjects     │
                          └──► attendances ◄── students, teachers
```

### 4.4 Row Level Security (RLS)

RLS está **activado en todas las tablas**. Las políticas utilizan funciones `SECURITY DEFINER` para evitar recursión:

- `public.is_admin()` — comprueba si `auth.uid()` corresponde a un perfil con rol `admin`.
- `public.current_role()` — devuelve el `role_enum` del usuario actual.
- `public.current_teacher_id()` — `teachers.id` del usuario actual.
- `public.current_student_id()` — `students.id` del usuario actual.

Reglas principales:

- **`profiles`** — cada usuario ve su propio perfil; admin ve todos.
- **`careers`, `groups`, `teachers`, `schedules`** — lectura para todos los autenticados; escritura solo admin.
- **`students`** — alumno ve solo el suyo; profesores y admin ven todos.
- **`subjects`** — profesor ve las suyas; alumno ve las que cursa; admin todo.
- **`enrollments`** — alumno ve las suyas; profesor las de sus materias; admin todo.
- **`attendances`** — alumno ve las suyas; profesor las que él registró o las de sus materias; admin todo. Inserción/actualización restringida al profesor titular o admin; borrado solo admin.

Migraciones complementarias en `supabase/000X_*.sql` añaden el rol `control_escolar`, ajustes finos de lectura y helpers de importación.

---

## 5. Autenticación y autorización

- **Proveedor:** Supabase Auth (email + password + magic link OTP).
- **Cliente:** `src/lib/supabase.ts` (PKCE flow, persistSession, storageKey `scaa.sb.auth`).
- **Login por código institucional:** el usuario nunca escribe su email. Ingresa su `code`, el RPC `get_email_by_code` resuelve el correo y se autentica con `signInWithPassword`.
- **Contexto global:** `src/context/AuthContext.tsx` escucha `onAuthStateChange`, carga `AppProfile` y dispara `bootstrapFromSupabase` que precarga las tablas relevantes al store local (`src/lib/dataStore.ts`).
- **Autorización:**
  - **Frontend:** redirecciones por rol en `src/routes/index.tsx` + layouts por rol.
  - **Backend:** RLS por rol (sección 4.4) — el frontend no es la única barrera.

---

## 6. Pantallas principales

### Autenticación
- `/login` — ingreso por código + contraseña.
- `/activar-cuenta` — solicitud de magic link de activación.
- `/auth/callback` — finaliza activación (define password).
- `/recuperar` — solicita correo de recuperación.
- `/reset-password` — define nueva contraseña.

Todas comparten `AuthVideoBackground` (video institucional) y branding Prepa Tala.

### Alumno (`/alumno`)
- `index` — saludo, % global, accesos rápidos.
- `credencial` — QR personal para pase de lista.
- `calendario` — vista semanal de clases.
- `materias` — desglose por materia con %.
- `historial` — registros cronológicos.
- `perfil` — datos personales.

### Profesor (`/profesor`)
- `index` — resumen del día, próximas clases.
- `clases` — lista de materias asignadas.
- `clase/:clave` — pase de lista (scanner + manual).
- `calendario` — horario semanal.
- `grupos` — alumnos en riesgo por grupo.
- `manual` — ajuste manual de asistencias.

### Administrador (`/admin`)
- `index` — KPIs globales.
- `usuarios`, `carreras`, `grupos`, `materias`, `horarios` — CRUD de catálogos.
- `importar` — carga masiva CSV.
- `estadisticas` — métricas institucionales.

### Control Escolar (`/control`)
- `index` — panel general.
- `asistencia` — vista filtrable por carrera/grupo/turno/fecha.
- `alumnos` — directorio académico.
- `materias` — supervisión por materia.
- `riesgo` — alumnos bajo el umbral mínimo.
- `evaluacion` — validación de períodos.
- `reportes` — exportación.

---

## 7. Funcionalidades implementadas

- ✅ Autenticación completa (login por código, activación por magic link, recuperación, reset).
- ✅ Cuatro dashboards por rol con sidebar dinámica, dark mode y branding institucional.
- ✅ CRUD administrativo de carreras, grupos, materias, horarios y usuarios.
- ✅ Importación masiva CSV (alumnos, profesores, catálogos).
- ✅ Generación de credencial digital con QR.
- ✅ Pase de lista vía scanner QR y captura manual.
- ✅ Cálculo de % de asistencia (global y por materia) con umbrales de riesgo.
- ✅ Vista de control escolar con filtros multinivel.
- ✅ Exportación de reportes (Excel/CSV vía `xlsx` y `papaparse`).
- ✅ RLS en todas las tablas + funciones helper `SECURITY DEFINER`.
- ✅ Branding unificado (logo, video de fondo, paleta institucional Prepa Tala).

---

## 8. Funcionalidades pendientes o parciales

- ⚠️ **Datos de tutor / contacto de emergencia** — no existe campo en `students` aún.
- ⚠️ **Notificaciones automáticas** (email/SMS) al alumno o tutor cuando supera umbral de faltas — pendiente.
- ⚠️ **Justificación de faltas con flujo de aprobación** — actualmente solo existe el estado `justified`, sin workflow.
- ⚠️ **Reportes PDF firmados institucionalmente** — exportación actual es CSV/XLSX.
- ⚠️ **Bitácora de auditoría** (`audit_log`) — no implementada; útil para Control Escolar.
- ⚠️ **Mobile app nativa** — el sistema es responsive web; no hay PWA instalable ni app nativa.
- ⚠️ **Métricas avanzadas** (tendencias, comparativas inter-grupales, predicción de deserción) — solo métricas básicas.
- ⚠️ **Calificaciones y trabajos de clase** — fuera de alcance actual.

---

## 9. Dependencias y tecnologías

### Stack
- **Frontend:** React 19 + TypeScript 5 + Vite 7.
- **Routing:** React Router DOM 6.
- **Styling:** Tailwind CSS 4 + shadcn/ui (Radix primitives) + tokens HSL semánticos en `src/styles.css`.
- **Estado servidor:** TanStack React Query 5.
- **Estado local:** store ligero `src/lib/dataStore.ts` poblado en bootstrap.
- **Formularios:** React Hook Form + Zod.
- **Backend:** Supabase externo (PostgreSQL + Auth + RPC); no aprovisionar Lovable Cloud.
- **QR:** `qrcode.react` (generación) + `html5-qrcode` (lectura).
- **CSV / XLSX:** `papaparse`, `xlsx`.
- **Charts:** `recharts`.
- **Animación:** `framer-motion`.
- **Iconografía:** `lucide-react`.

### Variables de entorno
```env
VITE_SUPABASE_URL=...
VITE_SUPABASE_ANON_KEY=...
```

### Scripts
```bash
bun install         # instalar dependencias
bun run dev         # entorno local
bun run build       # build producción
bun run lint        # ESLint
```

---

## 10. Consideraciones para futuras expansiones

### 10.1 Datos de tutor y contacto del alumno

Añadir a `students` (o crear tabla `student_contacts` 1:N para múltiples contactos):

```sql
alter table public.students
  add column tutor_full_name text,
  add column tutor_phone text,
  add column tutor_email text,
  add column tutor_relationship text,
  add column emergency_phone text;
```

Recomendación: tabla normalizada `student_contacts(student_id, type, name, phone, email, is_primary)` para permitir múltiples tutores y contactos de emergencia. Actualizar plantilla CSV en `src/utils/csvTemplates.ts`, formulario en `/admin/usuarios` y vista en `/alumno/perfil`.

### 10.2 Mejorar métricas de asistencia

- Vistas materializadas o `views` SQL para precalcular % por alumno/materia/grupo/carrera.
- KPIs: tendencia mensual, racha de asistencia, comparativa contra promedio grupal.
- Heatmap de faltas por día/hora para detectar patrones.
- Alertas predictivas: umbral móvil que avise antes de caer al límite reprobatorio.
- Endpoint RPC `attendance_summary(student_id, from, to)` para reducir cómputo en cliente.

### 10.3 Panel de control escolar (consolidación)

- Workflow de aprobación de justificaciones (estado intermedio `pending_justification`).
- Bandeja de incidencias y comunicaciones con tutores.
- Reportes oficiales PDF con sello institucional y firma digital.
- Auditoría: tabla `audit_log(actor_id, action, target_table, target_id, payload, created_at)`.

### 10.4 Módulo futuro de calificaciones y trabajos

Diseñar como subdominio independiente, no acoplado a asistencia:

```text
academic_periods (id, name, start, end)
assignments (id, subject_id, period_id, title, weight, due_date)
submissions (assignment_id, student_id, file_url, submitted_at, grade, feedback)
grades (student_id, subject_id, period_id, final_grade, status)
```

Reutilizar `profiles`, `students`, `subjects`, `enrollments`. Mantener separación: **asistencia** y **calificaciones** son módulos hermanos, no anidados, para evitar acoplar RLS y migraciones.

### 10.5 Buenas prácticas al extender

- **Nunca** romper la cadena `profiles ↔ students/teachers ↔ auth.users`.
- Toda nueva tabla en `public` debe incluir `GRANT` + `ENABLE RLS` + políticas en la misma migración.
- Las mutaciones críticas deben ir por RPC `SECURITY DEFINER` (patrón `upsert_student`, `upsert_teacher`, `link_profile_to_auth`) y no por inserts directos desde el cliente.
- Mantener el frontend agnóstico: las pantallas leen del store local poblado en bootstrap; las mutaciones actualizan store + Supabase.
- Cualquier nuevo rol debe añadirse al enum `role_enum`, al mapeo `ROLE_MAP` en `authService.ts`, a las redirecciones de `routes/index.tsx` y a las políticas RLS correspondientes.

---

## Licencia

Uso interno — Preparatoria Regional de Tala / Universidad de Guadalajara.

## Asignación de horarios — revisión pendiente

La gestión real de asignaciones/propuestas, aislamiento por impartición y PDF está preparada sin aplicar SQL ni desplegar. Ver [documentación de revisión](docs/asignacion-horarios.md). No ejecutar automáticamente `supabase/0014_schedule_assignments.sql`: requiere comparar el esquema real y autorización del propietario. No usar seed ni habilitar otra base.
