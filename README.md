# SCAA — Sistema de Control de Asistencia Académica

Plataforma institucional **frontend-only** para control de asistencia universitaria con tres roles (alumno, profesor, administrador), escáner real de QR y código de barras, importación CSV, credencial digital y dashboards.

> ⚠️ El proyecto se generó sobre la plantilla de Lovable, que usa **TanStack Start** con **TanStack Router** (file-based routing). Se utiliza **únicamente en modo SPA cliente** (sin SSR, sin server functions, sin backend). Funcionalmente equivale a un Vite + React SPA y se despliega sin problema en Vercel.

## Stack

- Vite + React 19 + TypeScript
- TanStack Router (file-based, SPA)
- TailwindCSS v4 + shadcn/ui
- Framer Motion · Recharts
- html5-qrcode · qrcode.react · react-barcode
- PapaParse (CSV)
- Persistencia mock en `localStorage`

## Cuentas demo

| Rol        | Código  | Contraseña  |
| ---------- | ------- | ----------- |
| Alumno     | `A1001` | `123456`    |
| Profesor   | `P201`  | `123456`    |
| Admin      | `ADMIN` | `admin123`  |

## Instalación

```bash
npm install
npm run dev
```

Abre http://localhost:8080.

## Variables de entorno

Copia `.env.example` a `.env`:

```bash
cp .env.example .env
```

Las variables solo se usan cuando conectes Supabase manualmente más adelante. La app **funciona sin ellas** porque todos los datos viven en `src/mock/`.

## Estructura

```
src/
  routes/        rutas SPA (TanStack file-based)
  components/    UI, layout, attendance, csv
  services/      capa desacoplada (auth, student, teacher, admin, csv)
  mock/          datos semilla + persistencia localStorage
  context/       Auth + Theme
  utils/         reglas de asistencia, fechas, plantillas CSV
  types/         tipos compartidos
```

## Características

- **Login** institucional con imagen, glassmorphism, logo blanco, mostrar contraseña, recordar sesión.
- **Activación de cuenta** en pasos (código + correo → contraseña → éxito).
- **Recuperar contraseña** con flujo visual.
- **Alumno**: dashboard con KPIs, materias con progreso, calendario semanal, credencial digital con QR + código de barras y modo brillo máximo, historial filtrable, perfil.
- **Profesor**: dashboard, agenda semanal, **escáner real** (`html5-qrcode`) para QR y barcode, **modo vinculación**, edición manual con filtros, alumnos en riesgo.
- **Admin**: usuarios, carreras, grupos, materias, horarios, **importación CSV real** con PapaParse + preview + validación de columnas, **plantillas CSV descargables**, estadísticas con gráficas.
- Dark mode, sidebar colapsable, mobile-first responsive.

## Despliegue en Vercel

1. Sube el repositorio a GitHub.
2. En Vercel: **New Project** → Import. Framework: *Vite*. Build command: `npm run build`. Output directory: `dist/`.
3. Agrega las variables de entorno cuando conectes Supabase.

## Migración futura a Supabase

Toda la lógica de datos vive en `src/services/`. Cada función está pensada para ser reemplazada por una llamada al cliente de Supabase, manteniendo la misma firma:

```ts
// authService.login(code, password) → supabase.auth.signInWithPassword(...)
// studentService.statsForStudent(code) → SELECT con RLS
// adminService.addStudent(payload) → INSERT en tabla students
// csvService.importRows(...) → batch INSERT
```

Las llaves `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` están preparadas en `.env.example`.

## Licencia

Uso institucional.
