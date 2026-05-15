# Migración a Supabase — Guía paso a paso

Este proyecto está diseñado para funcionar **sin Lovable Cloud**, conectando
Supabase de forma manual con `@supabase/supabase-js` y variables `.env`.

---

## 1. Crear el proyecto en Supabase

1. Entra a <https://supabase.com> y crea un proyecto nuevo.
2. En **Project Settings → API**, copia:
   - `Project URL` → `VITE_SUPABASE_URL`
   - `anon public key` → `VITE_SUPABASE_ANON_KEY`

## 2. Configurar `.env` local

Copia `.env.example` a `.env` y completa:

```env
VITE_SUPABASE_URL=https://xxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
VITE_USE_SUPABASE=false   # ponlo en true cuando quieras usar Supabase real
```

> **Nunca** subas `.env` a Git. Solo `.env.example` queda versionado.

## 3. Aplicar el esquema SQL

Ve a **SQL Editor** en el dashboard de Supabase y ejecuta en orden:

1. `supabase/schema.sql` — crea enums, tablas, índices, triggers, RLS.
2. `supabase/seed.sql` — inserta datos demo (admin, profesor, alumno, materias).

Credenciales demo después del seed (mismas que la versión mock):

| Rol      | Código  | Password   |
|----------|---------|------------|
| Admin    | `ADMIN` | `admin123` |
| Profesor | `P201`  | `123456`   |
| Alumno   | `A1001` | `123456`   |

## 4. Estructura del código

```
src/
  lib/
    supabase.ts              # cliente único + flag SUPABASE_ENABLED
  types/
    db.ts                    # tipos manuales (regenerables con CLI)
  services/
    *.ts                     # servicios MOCK (vigentes — no rompen UI)
    supabase/
      authService.ts         # servicios REALES contra Supabase
      studentService.ts
      teacherService.ts
      adminService.ts
      csvService.ts
supabase/
  schema.sql                 # DDL completo (enums, tablas, RLS)
  seed.sql                   # datos demo
```

## 5. Migración progresiva (recomendado)

Los servicios mock siguen funcionando exactamente como hoy. Para migrar
una pantalla a Supabase real, reemplaza el import en ese archivo:

```ts
// antes (mock, síncrono):
import { adminService } from "@/services/adminService";
const subjects = adminService.listSubjects();

// después (real, asíncrono):
import { adminService } from "@/services/supabase/adminService";
const subjects = await adminService.listSubjects();
```

> Los servicios reales son **async** — usa `useEffect` + `useState` o
> TanStack Query para cargar datos.

## 6. Regenerar tipos automáticamente (opcional)

Cuando modifiques el esquema, sustituye `src/types/db.ts` con la salida
de la CLI oficial:

```bash
npx supabase gen types typescript --project-id <tu-id> --schema public > src/types/db.ts
```

## 7. RLS — modo desarrollo

Las políticas en `schema.sql` asumen que en el futuro `profiles.id`
coincidirá con `auth.uid()` (Supabase Auth). Mientras uses login
personalizado contra `profiles`, tienes dos opciones:

- **Dev rápido:** desactiva RLS temporalmente (`alter table … disable row level security`).
- **Producción:** migra el login a Supabase Auth (`auth.signInWithPassword`)
  y crea cada `auth.users.id` igual al `profiles.id`.

## 8. Deploy

```bash
npm install
npm run dev          # local
npm run build        # build de producción
```

Despliegue en Vercel:

1. Importa el repo desde GitHub.
2. Framework preset: **Vite** (auto-detectado).
3. En **Environment Variables**, añade `VITE_SUPABASE_URL`,
   `VITE_SUPABASE_ANON_KEY` y `VITE_USE_SUPABASE=true`.
4. Deploy.
