# 🎓 SIA — Sistema Inteligente Académico

<div align="center">

![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)
![GitHub](https://img.shields.io/badge/GitHub-100000?style=for-the-badge&logo=github&logoColor=white)

</div>

<p align="center">
  <strong>Un sistema moderno de gestión académica para Preparatoria Regional de Tala.</strong><br/>
  Control de asistencia, horarios, credenciales digitales y administración escolar — todo en una sola plataforma.
</p>

---

## 📋 Índice

1. [Introducción](#introducción)
2. [Objetivos del Proyecto](#objetivos-del-proyecto)
3. [Características Principales](#características-principales)
4. [Stack Tecnológico](#stack-tecnológico)
5. [Arquitectura del Sistema](#arquitectura-del-sistema)
6. [Base de Datos y Supabase](#base-de-datos-y-supabase)
7. [Autenticación y Seguridad RLS](#autenticación-y-seguridad-rls)
8. [Instalación y Configuración](#instalación-y-configuración)
9. [Variables de Entorno](#variables-de-entorno)
10. [Estructura del Proyecto](#estructura-del-proyecto)
11. [Capturas de Pantalla](#capturas-de-pantalla)
12. [Desafíos Superados](#desafíos-superados)
13. [Mejoras Futuras](#mejoras-futuras)
14. [Autor](#autor)

---

## 🎯 Introducción

**SIA** es una aplicación web integral diseñada para el Preparatoria Regional de Tala, orientada a digitalizar y optimizar la gestión académica del plantel. La plataforma conecta a tres actores clave — **alumnos**, **profesores** y **administradores** — en un ecosistema unificado que abarca desde el control de asistencia mediante QR hasta la administración de carreras, grupos y materias.

El sistema fue construido con un enfoque en la **seguridad**, **escalabilidad** y **experiencia de usuario**, utilizando tecnologías modernas del ecosistema web.

---

## 🚀 Objetivos del Proyecto

| Objetivo | Descripción |
|----------|-------------|
| 🎓 **Digitalizar la gestión académica** | Reemplazar procesos manuales de asistencia, horarios y credenciales con una plataforma web accesible desde cualquier dispositivo. |
| 🔒 **Garantizar la seguridad de datos** | Implementar autenticación robusta y políticas de seguridad a nivel de fila (RLS) para proteger la información sensible de estudiantes y docentes. |
| 📱 **Ofrecer multiplataforma** | Diseñar una interfaz responsive que funcione en escritorio, tablet y móvil sin pérdida de funcionalidad. |
| ⚡ **Optimizar el flujo de asistencia** | Permitir a los profesores registrar asistencia en tiempo real mediante escaneo de códigos QR, con validación instantánea de alumno por materia. |
| 🏗️ **Facilitar la administración** | Centralizar la importación de datos (CSV), gestión de usuarios, carreras, grupos y materias en un panel de administración intuitivo. |

---

## ✨ Características Principales

### 👨‍🎓 Módulo de Alumno
- **Credencial digital** con código de barras institucional.
- **Calendario semanal** de clases con horarios personalizados.
- **Visualización de materias** inscritas con detalle de profesor y grupo.
- **Historial de asistencia** con estadísticas de presencia/ausencia.
- **Perfil académico** vinculado a carrera, grupo y semestre.

### 👨‍🏫 Módulo de Profesor
- **Pase de lista digital** con escaneo de QR en tiempo real.
- **Dashboard de "Mis clases"** con conteo de alumnos, promedio de asistencia y grupos en riesgo.
- **Calendario de agenda** semanal con horarios asignados.
- **Edición manual** de asistencias para correcciones.

### 🛠️ Módulo de Administración
- **Importación masiva** de alumnos, profesores y materias vía CSV.
- **Gestión de carreras**, grupos y materias.
- **Panel de estadísticas** y reportes de asistencia.
- **Administración de usuarios** y activación de cuentas.
- **Configuración de horarios** y calendarios escolares.

### 🔐 Autenticación y Activación
- Login con **código institucional** + contraseña.
- **Activación de cuentas** vía magic link (OTP) con vinculación automática a perfil.
- **Recuperación de contraseña** con flujo de reset seguro.
- **Control de roles** (alumno, profesor, admin) con acceso segmentado.

---

## 🛠️ Stack Tecnológico

### Frontend
| Tecnología | Versión | Propósito |
|------------|---------|-----------|
| **React** | 19 | Biblioteca principal para construcción de interfaces declarativas. |
| **Vite** | 7 | Build tool ultrarrápida con HMR instantáneo y optimización para producción. |
| **TypeScript** | 5.x | Tipado estricto para robustez y mantenibilidad del código. |
| **Tailwind CSS** | 4 | Framework de utilidades para diseño responsive y consistente. |
| **shadcn/ui** | — | Componentes UI accesibles y personalizables (dialogs, tables, forms, etc.). |
| **Framer Motion** | — | Animaciones fluidas y transiciones de interfaz. |
| **Recharts** | — | Visualización de datos y gráficos estadísticos. |
| **Sonner** | — | Notificaciones toast elegantes y no intrusivas. |
| **Lucide React** | — | Iconografía moderna y consistente. |

### Backend & Base de Datos
| Tecnología | Propósito |
|------------|-----------|
| **Supabase** | Backend-as-a-Service: PostgreSQL, Auth, RLS, Storage y RPCs serverless. |
| **PostgreSQL** | Base de datos relacional con tipos personalizados, constraints y relaciones robustas. |
| **Row Level Security (RLS)** | Políticas de seguridad a nivel de fila para aislamiento de datos por rol y usuario. |

### DevOps & Herramientas
| Tecnología | Propósito |
|------------|-----------|
| **GitHub** | Control de versiones y colaboración en equipo. |
| **Vercel** | Despliegue continuo con SPA rewrites y edge network. |
| **ESLint + Prettier** | Linting y formateo automatizado del código. |

---

## 🏗️ Arquitectura del Sistema

```
┌─────────────────────────────────────────────────────────────┐
│                      CLIENTE (Navegador)                     │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐        │
│  │   Alumno     │  │   Profesor   │  │    Admin     │        │
│  │   Panel      │  │   Panel      │  │    Panel     │        │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘        │
│         │                  │                  │               │
│  ┌──────▼──────────────────▼──────────────────▼───────┐       │
│  │              React 19 + Vite (SPA)                  │       │
│  │  • React Router DOM 6  • Tailwind CSS             │       │
│  │  • shadcn/ui          • Framer Motion             │       │
│  │  • Recharts           • Sonner                    │       │
│  └──────────────────────┬─────────────────────────────┘       │
│                         │                                     │
│  ┌──────────────────────▼─────────────────────────────┐       │
│  │              Capa de Servicios (Frontend)            │       │
│  │  • authService.ts    • bootstrap.ts                │       │
│  │  • studentService.ts • teacherService.ts           │       │
│  │  • adminService.ts   • csvService.ts               │       │
│  └──────────────────────┬─────────────────────────────┘       │
│                         │ HTTPS / REST / RPC                 │
└─────────────────────────┼─────────────────────────────────────┘
                          │
┌─────────────────────────▼─────────────────────────────────────┐
│                    SUPABASE CLOUD                              │
│  ┌─────────────────────────────────────────────────────────┐  │
│  │  🔐 AUTH (Supabase Auth)                                │  │
│  │  • Login con email/password                              │  │
│  │  • Magic Links (OTP) para activación                     │  │
│  │  • Reset de contraseña                                   │  │
│  │  • JWT tokens con refresh automático                     │  │
│  └─────────────────────────────────────────────────────────┘  │
│  ┌─────────────────────────────────────────────────────────┐  │
│  │  🗄️  POSTGRESQL + RLS                                    │  │
│  │  • Tablas: profiles, students, teachers, subjects        │  │
│  │  • Tablas: groups, careers, schedules, enrollments       │  │
│  │  • Tablas: attendances                                   │  │
│  │  • Políticas RLS por rol (alumno, profesor, admin)       │  │
│  └─────────────────────────────────────────────────────────┘  │
│  ┌─────────────────────────────────────────────────────────┐  │
│  │  ⚡ RPCs SERVER-SIDE (PostgreSQL functions)             │  │
│  │  • link_profile_to_auth() — vinculación Auth ↔ Profile │  │
│  │  • upsert_student() — importación con relaciones       │  │
│  │  • upsert_teacher() — importación con relaciones       │  │
│  │  • upsert_subject() — vinculación teacher_id/group_id    │  │
│  │  • current_profile_id(), current_student_id()          │  │
│  │  • current_teacher_id(), is_admin()                      │  │
│  └─────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

### Flujo de Datos

1. **Autenticación**: El usuario inicia sesión con código institucional. Supabase Auth resuelve el email vía RPC, valida credenciales y devuelve un JWT.
2. **Bootstrap**: Tras login, el frontend ejecuta `bootstrapFromSupabase()` que hidrata el store local con datos del perfil, materias, horarios y asistencias.
3. **Operaciones**: Las lecturas/escrituras pasan por RLS, que valida el rol del usuario y restringe el acceso a sus propios datos.
4. **Importación**: El admin sube CSVs que el frontend parsea y envía a RPCs server-side, garantizando integridad relacional (profiles ↔ students/teachers).

---

## 🗄️ Base de Datos y Supabase

### Modelo Relacional Principal

```sql
auth.users              ←──┐    (Autenticación nativa de Supabase)
                           │
profiles                ←──┤    (Perfiles académicos vinculados)
  ├── auth_user_id (FK) ───┘
  ├── code (único institucional)
  ├── role: student | teacher | admin
  └── datos personales

students                ←──┐    (Datos específicos de alumno)
  └── profile_id (FK) ─────┘
  ├── career_id → careers
  ├── group_id  → groups
  └── semester, shift, status

teachers                ←──┐    (Datos específicos de profesor)
  └── profile_id (FK) ─────┘
  └── department, status

subjects
  ├── career_id → careers
  ├── teacher_id → teachers
  └── group_id → groups

enrollments             ←──┐    (Inscripción alumno ↔ materia)
  ├── student_id → students
  └── subject_id → subjects

attendances             ←──┐    (Registro de asistencia)
  ├── enrollment_id → enrollments
  └── date, status (present | absent | justified)

schedules               ←──┐    (Horarios de clase)
  └── subject_id → subjects
  └── day_of_week, start_time, end_time, classroom
```

### Migraciones Disponibles

| Migración | Propósito |
|-----------|-----------|
| `schema.sql` | DDL base: tablas, tipos, enums, constraints y triggers. |
| `0002_auth_link.sql` | Vinculación inicial `auth.users` ↔ `profiles` con helpers RLS. |
| `0003_auth_profile_link_by_email.sql` | Endurece la vinculación usando siempre `auth.users.id`. |
| `0004_import_helpers.sql` | RPCs `upsert_student`, `upsert_teacher`, `upsert_subject` para importación masiva con integridad relacional. |
| `0005_fix_students_self_rls.sql` | Corrige política RLS de `students` para usar `current_profile_id()` en lugar de `auth.uid()`. |
| `0006_fix_teacher_reads.sql` | Reescribe políticas de lectura para profesor con helpers `SECURITY DEFINER`. |
| `0007_fix_student_reads.sql` | Añade `current_student_subject_ids()` y corrige `subjects_read` para evitar recursión RLS. |

---

## 🔐 Autenticación y Seguridad RLS

### Flujo de Autenticación

```
┌─────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   Usuario   │────▶│  Código + Pass  │────▶│  Supabase Auth  │
│             │     │  (login.tsx)    │     │  (signInWithPw) │
└─────────────┘     └─────────────────┘     └────────┬────────┘
                                                       │
                              ┌────────────────────────┘
                              ▼
                    ┌─────────────────┐
                    │ link_profile_to_  │
                    │ auth(p_code,      │
                    │ p_email)          │
                    └────────┬────────┘
                             │
              ┌──────────────┼──────────────┐
              ▼              ▼              ▼
        ┌─────────┐   ┌──────────┐   ┌──────────┐
        │ Alumno  │   │ Profesor │   │  Admin   │
        │ Panel   │   │ Panel    │   │ Panel    │
        └─────────┘   └──────────┘   └──────────┘
```

### Row Level Security (RLS)

El sistema implementa **políticas de seguridad a nivel de fila** que garantizan que cada usuario solo vea y modifique sus propios datos:

- **`profiles`**: Cada usuario lee/actualiza solo su propio perfil (vía `auth_user_id`).
- **`students`**: Un alumno accede solo al registro cuyo `profile_id` coincide con su perfil vinculado.
- **`teachers`**: Un profesor accede solo a su registro docente asociado.
- **`enrollments`**: Alumnos ven inscripciones de sus materias; profesores ven inscripciones de materias que imparten.
- **`attendances`**: Lectura segmentada por rol — alumnos ven su historial, profesores ven asistencias de sus clases.
- **`subjects`**: Lectura pública para autenticados, escritura restringida a admin.
- **`schedules`**: Lectura pública para autenticados (todos ven horarios de todas las materias).

### Helpers de Seguridad (PostgreSQL)

```sql
-- Devuelve el profiles.id del usuario autenticado
CREATE OR REPLACE FUNCTION public.current_profile_id() RETURNS uuid ...

-- Devuelve el students.id vinculado al perfil actual
CREATE OR REPLACE FUNCTION public.current_student_id() RETURNS uuid ...

-- Devuelve el teachers.id vinculado al perfil actual
CREATE OR REPLACE FUNCTION public.current_teacher_id() RETURNS uuid ...

-- Verifica si el usuario actual tiene rol admin
CREATE OR REPLACE FUNCTION public.is_admin() RETURNS boolean ...
```

Todas las funciones críticas usan `SECURITY DEFINER` para ejecutar con privilegios elevados y evitar recursiones en políticas RLS.

---

## ⚙️ Instalación y Configuración

### Requisitos Previos

- **Node.js** 18+ y **npm**
- Cuenta en **[Supabase](https://supabase.com)** (proyecto gratuito suficiente)

### Paso 1 — Clonar el repositorio

```bash
git clone https://github.com/tu-usuario/sia-prepa-tala.git
cd sia-prepa-tala
```

### Paso 2 — Instalar dependencias

```bash
npm install
```

### Paso 3 — Configurar variables de entorno

```bash
cp .env.example .env.local
```

Edita `.env.local` con tus credenciales de Supabase (ver sección siguiente).

### Paso 4 — Aplicar migraciones en Supabase

1. Accede al **SQL Editor** de tu proyecto Supabase.
2. Ejecuta las migraciones en orden:
   ```
   1. schema.sql
   2. 0002_auth_link.sql
   3. 0003_auth_profile_link_by_email.sql
   4. 0004_import_helpers.sql
   5. 0005_fix_students_self_rls.sql
   6. 0006_fix_teacher_reads.sql
   7. 0007_fix_student_reads.sql
   ```
3. (Opcional) Ejecuta `seed.sql` para datos de demostración.

### Paso 5 — Configurar Auth en Supabase

- **Site URL**: `http://localhost:5173`
- **Redirect URLs**: `http://localhost:5173/auth/callback`

### Paso 6 — Iniciar servidor de desarrollo

```bash
npm run dev
```

La aplicación estará disponible en `http://localhost:5173`.

### Build de producción

```bash
npm run build
npm run preview
```

---

## 🔑 Variables de Entorno

Crea un archivo `.env.local` en la raíz del proyecto con el siguiente contenido:

```env
# Supabase Project
VITE_SUPABASE_URL=https://<tu-proyecto>.supabase.co
VITE_SUPABASE_ANON_KEY=<tu-anon-key-publica>
```

> ⚠️ **Importante**: `VITE_SUPABASE_ANON_KEY` es la clave pública (anon) de tu proyecto. Nunca expongas la `service_role_key` en el frontend.

---

## 📁 Estructura del Proyecto

```
sia-prepa-tala/
│
├── 📄 .env.example              # Plantilla de variables de entorno
├── 📄 .env.local                # Variables locales (no commitear)
├── 📄 index.html                # Punto de entrada HTML
├── 📄 package.json              # Dependencias y scripts
├── 📄 vite.config.ts            # Configuración de Vite
├── 📄 tsconfig.json             # Configuración de TypeScript
├── 📄 vercel.json               # Rewrites para SPA en Vercel
│
├── 📁 src/
│   ├── 📁 routes/               # Páginas enrutadas (React Router DOM 6)
│   │   ├── login.tsx            # Login con video de fondo
│   │   ├── activar-cuenta.tsx   # Flujo de activación por magic link
│   │   ├── recuperar.tsx        # Solicitud de reset de contraseña
│   │   ├── reset-password.tsx   # Formulario de nueva contraseña
│   │   ├── auth.callback.tsx    # Callback post-activación
│   │   ├── alumno.tsx           # Layout de alumno
│   │   ├── alumno.index.tsx     # Dashboard del alumno
│   │   ├── alumno.credencial.tsx
│   │   ├── alumno.calendario.tsx
│   │   ├── alumno.materias.tsx
│   │   ├── alumno.historial.tsx
│   │   ├── alumno.perfil.tsx
│   │   ├── profesor.tsx         # Layout de profesor
│   │   ├── profesor.index.tsx
│   │   ├── profesor.calendario.tsx
│   │   ├── profesor.clases.tsx
│   │   ├── profesor.clase.$clave.tsx  # Pase de lista con QR
│   │   ├── profesor.grupos.tsx
│   │   ├── profesor.manual.tsx
│   │   ├── admin.tsx            # Layout de administrador
│   │   ├── admin.index.tsx
│   │   ├── admin.usuarios.tsx
│   │   ├── admin.carreras.tsx
│   │   ├── admin.grupos.tsx
│   │   ├── admin.materias.tsx
│   │   ├── admin.horarios.tsx
│   │   ├── admin.importar.tsx
│   │   └── admin.estadisticas.tsx
│   │
│   ├── 📁 services/             # Capa de datos y lógica de negocio
│   │   ├── authService.ts       # Auth: login, logout, activación, reset
│   │   ├── bootstrap.ts         # Hidratación del store desde Supabase
│   │   ├── studentService.ts    # Operaciones de alumno
│   │   ├── teacherService.ts    # Operaciones de profesor
│   │   ├── adminService.ts      # CRUD administrativo
│   │   └── csvService.ts        # Parseo e importación de CSVs
│   │
│   ├── 📁 components/           # Componentes reutilizables
│   │   ├── layout/AppShell.tsx  # Shell con navegación lateral
│   │   ├── attendance/Scanner.tsx  # Escáner QR para asistencia
│   │   └── ui/                  # Componentes shadcn/ui (button, dialog, table, etc.)
│   │
│   ├── 📁 context/              # Contextos de React
│   │   ├── AuthContext.tsx      # Estado global de autenticación
│   │   └── ThemeContext.tsx     # Tema claro/oscuro
│   │
│   ├── 📁 lib/                  # Utilidades y configuración
│   │   ├── supabase.ts          # Cliente Supabase (browser)
│   │   ├── dataStore.ts         # Store local reactivo (cache)
│   │   ├── utils.ts             # Helpers generales (cn, etc.)
│   │   └── brand.ts             # Constantes de marca
│   │
│   ├── 📁 types/                # Tipos de TypeScript
│   │   ├── index.ts             # Tipos del dominio
│   │   └── db.ts                # Tipos de Supabase
│   │
│   ├── 📁 hooks/                # Custom hooks
│   │   └── use-mobile.tsx       # Detección de viewport móvil
│   │
│   ├── 📁 utils/                # Utilidades de dominio
│   │   ├── attendanceRules.ts   # Reglas de cálculo de asistencia
│   │   ├── csvTemplates.ts      # Plantillas CSV para importación
│   │   └── dateFmt.ts           # Formateo de fechas
│   │
│   ├── App.tsx                  # Componente raíz con enrutamiento
│   ├── main.tsx                 # Punto de entrada React
│   └── styles.css               # Estilos globales + tokens de diseño
│
├── 📁 supabase/                 # Migraciones y schema SQL
│   ├── schema.sql               # DDL base completo
│   ├── 0002_auth_link.sql       # Vinculación Auth ↔ Profiles
│   ├── 0003_auth_profile_link_by_email.sql
│   ├── 0004_import_helpers.sql  # RPCs de importación masiva
│   ├── 0005_fix_students_self_rls.sql
│   ├── 0006_fix_teacher_reads.sql
│   ├── 0007_fix_student_reads.sql
│   └── seed.sql                 # Datos de demostración
│
└── 📄 README.md                 # Este documento
```

---

## 📸 Capturas de Pantalla

> 🖼️ *Las siguientes capturas muestran las pantallas principales del sistema.*

### 🔐 Login
![Login](docs/screenshots/login.png)
*Pantalla de inicio de sesión con video animado de fondo y overlay oscuro para legibilidad.*

### 🎓 Dashboard del Alumno
![Alumno Dashboard](docs/screenshots/alumno-dashboard.png)
*Panel principal del alumno con resumen de materias, próximas clases y estadísticas de asistencia.*

### 🪪 Credencial Digital
![Credencial](docs/screenshots/credencial.png)
*Credencial digital con foto, datos del alumno, carrera, grupo y código de barras institucional.*

### 📅 Calendario Semanal
![Calendario](docs/screenshots/calendario.png)
*Vista semanal de horarios con materias, salones y bloques de tiempo.*

### 📋 Pase de Lista (Profesor)
![Pase de Lista](docs/screenshots/pase-lista.png)
*Escaneo de QR en tiempo real con validación de alumno por materia y registro de asistencia.*

### 📊 Dashboard del Profesor
![Profesor Dashboard](docs/screenshots/profesor-dashboard.png)
*Panel de "Mis clases" con conteo de alumnos, promedio de asistencia y grupos en riesgo.*

### 🛠️ Panel de Administración
![Admin Panel](docs/screenshots/admin-panel.png)
*Importación masiva de datos, gestión de usuarios, carreras, grupos y materias.*

---

## 🧗 Desafíos Superados

### 1. 🔗 Vinculación Auth ↔ Profiles ↔ Students/Teachers
**Problema**: Los usuarios se autenticaban correctamente en Supabase Auth, pero el frontend no encontraba sus datos académicos porque `profiles.auth_user_id` no se vinculaba automáticamente con `auth.users.id`.

**Solución**: Se implementó la función `link_profile_to_auth()` con `SECURITY DEFINER` que vincula el perfil pre-existente (cargado por admin) con la sesión Auth recién creada, usando email como clave de unión. Se corrigieron múltiples políticas RLS para usar `current_profile_id()` en lugar de comparar `profile_id` directamente contra `auth.uid()`.

### 2. 🛡️ Recursión en Políticas RLS
**Problema**: Las políticas `subjects_read` y `enrollments_read` usaban subconsultas sobre tablas también protegidas por RLS, causando recursión infinita y retornando 0 filas.

**Solución**: Se crearon funciones auxiliares `SECURITY DEFINER` como `current_student_subject_ids()` y `current_student_id()` que ejecutan con privilegios elevados, evitando la recursión y devolviendo los datos correctos.

### 3. 📥 Importación Masiva con Integridad Relacional
**Problema**: Al importar CSVs de materias, los campos `teacher_id` y `group_id` quedaban `NULL` porque el frontend no conocía los UUIDs internos de Supabase.

**Solución**: Se desarrollaron RPCs server-side (`upsert_student`, `upsert_teacher`, `upsert_subject`) que reciben códigos legibles (ej. "T123", "Grupo A") y resuelven internamente los UUIDs correctos, garantizando integridad referencial.

### 4. 🎥 Video de Fondo en Login
**Problema**: Añadir un video fullscreen como fondo del login sin afectar performance ni legibilidad del formulario.

**Solución**: Video con `autoPlay`, `muted`, `loop`, `playsInline` y `preload="auto"`, combinado con un gradiente oscuro (`bg-gradient-to-br from-black/80 via-black/60 to-black/85`) que garantiza contraste suficiente para los inputs y botones.

---

## 🔮 Mejoras Futuras

| Mejora | Descripción | Prioridad |
|--------|-------------|-----------|
| 🔔 **Notificaciones push** | Alertas de clase próxima, asistencia marcada, o recordatorios de activación. | Alta |
| 📱 **PWA (Progressive Web App)** | Instalación en dispositivos móviles, funcionamiento offline parcial, icono en home screen. | Alta |
| 📊 **Reportes exportables** | Generación de PDFs/Excel con historial de asistencia, reportes de grupos en riesgo. | Media |
| 🤖 **IA para predicción de riesgo** | Modelo que predice qué alumnos están en riesgo de reprobación basado en patrones de asistencia. | Media |
| 🌍 **Multi-campus** | Soporte para múltiples centros universitarios bajo una misma instancia. | Baja |
| 🔗 **Integración con Moodle** | Sincronización de calificaciones y materias con plataformas LMS existentes. | Baja |
| 📅 **Calendario académico interactivo** | Arrastrar y soltar para reprogramar clases, con notificaciones automáticas. | Media |

---

## 👨‍💻 Autor

**Desarrollado para Preparatoria Regional de Tala** — *Centro Universitario de los Valles, Universidad de Guadalajara.*

> Este proyecto fue construido como una solución integral de gestión académica, priorizando la seguridad de datos, la experiencia de usuario y la escalabilidad del sistema. La arquitectura basada en Supabase permite un backend serverless robusto sin necesidad de infraestructura propia, mientras que el frontend en React + Vite garantiza una experiencia fluida y moderna.

📧 Contacto: [tu-email@ejemplo.com](mailto:tu-email@ejemplo.com)
🔗 GitHub: [@tu-usuario](https://github.com/tu-usuario)

---

<div align="center">

**⭐ Si este proyecto te resulta útil, no olvides darle una estrella.**

*Hecho con 💙 y mucho ☕ para la comunidad académica de Preparatoria Regional de Tala.*

</div>
