# SIA — Setup, Supabase y Deploy

Proyecto **Vite + React + react-router-dom** (SPA puro). Sin TanStack, sin SSR,
sin Lovable Cloud. Backend = Supabase administrado por ti.

---

## 1. Variables de entorno

Copia `.env.example` → `.env.local`:

```env
VITE_SUPABASE_URL=https://xxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
```

Solo se usan estas dos. No subir `.env*` a Git.

## 2. Crear proyecto en Supabase

1. <https://supabase.com> → **New project**.
2. **Project Settings → API** → copia `Project URL` y `anon public key`.
3. **Authentication → URL Configuration**:
   - Site URL: `https://<tu-dominio-vercel>`
   - Redirect URLs (añade ambas):
     - `https://<tu-dominio-vercel>/auth/callback`
     - `https://<tu-dominio-vercel>/reset-password`
     - `http://localhost:5173/auth/callback`
     - `http://localhost:5173/reset-password`
4. **Authentication → Email Templates**: revisa "Magic link" y "Reset password"
   para que el botón apunte a `{{ .ConfirmationURL }}` (default).

## 3. Aplicar SQL

En **SQL Editor**, en orden:

1. `supabase/schema.sql` — enums, tablas, índices, triggers, RLS base.
2. `supabase/0002_auth_link.sql` — añade `profiles.auth_user_id`, RPCs
   (`get_email_by_code`, `link_profile_to_auth`, `get_masked_email_by_code`)
   y reescribe los helpers RLS (`current_profile_id`, `current_role`,
   `is_admin`, `current_teacher_id`, `current_student_id`).
3. `supabase/seed.sql` — datos demo opcionales (carreras, grupos, materias,
   un alumno/profesor/admin pre-cargados). **Producción: omite este paso**
   y carga datos reales por CSV.

> Si en algún momento ves "infinite recursion in policy", revisa que las
> policies usen las funciones `SECURITY DEFINER` de `0002_auth_link.sql`
> (consultan `profiles` sin recursión).

## 4. Auth flow

### Login
- Usuario escribe **código institucional** + contraseña.
- `authService.loginWithCode` → RPC `get_email_by_code` → `signInWithPassword`.
- `AuthContext.onAuthStateChange` carga el profile vía `auth_user_id`
  y dispara `bootstrap` (descarga datos según el rol).

### Activación de cuenta (`/activar-cuenta` → `/auth/callback`)
1. Usuario escribe código + correo institucional.
2. `startActivation` valida que coincidan y envía **magic link** (OTP).
3. El correo abre `/auth/callback?flow=activate&code=...` con sesión activa.
4. Usuario fija contraseña → `completeActivation`:
   - `auth.updateUser({ password })`
   - RPC `link_profile_to_auth(code, email)` vincula `profiles.auth_user_id`.

### Recuperar contraseña (`/recuperar` → `/reset-password`)
1. Usuario escribe código institucional.
2. `requestPasswordReset` → `resetPasswordForEmail` con `redirectTo=/reset-password`.
3. El correo aterriza en `/reset-password` con sesión `recovery`.
4. Usuario fija nueva contraseña → `auth.updateUser({ password })`.

### Sesión
- Persistencia automática (`localStorage`, key `scaa.sb.auth`).
- Refresh automático (`autoRefreshToken: true`).
- `logout` → `signOut()` + limpia el store local.
- Expiración: el listener `onAuthStateChange` recibe `SIGNED_OUT` y la UI
  redirige a `/login`.

## 5. RLS (modelo)

- `alumno`: solo ve su `student` y attendance propio (helper `current_student_id`).
- `profesor`: solo ve materias/grupos asignados (helper `current_teacher_id`).
- `admin`: acceso total (helper `is_admin`).
- Todos los helpers son `SECURITY DEFINER` → **sin recursión** en las policies.

## 6. Importar datos (CSV)

`/admin/importar` usa `csvService.importCsvRows` que inserta directo en
Supabase (carreras, grupos, materias, alumnos, profesores, enrollments,
schedules). Valida duplicados por código/CURP/email antes de insertar.

## 7. Asistencia (Scanner)

`Scanner` lee QR/código manual:
1. `studentService.findByCode` (Supabase).
2. `attendanceService.isEnrolled` valida que esté inscrito en la materia.
3. `attendanceService.record` inserta en `attendance` con `recorded_by = current_profile_id()`.

## 8. Deploy en Vercel

1. Import repo en Vercel.
2. **Framework preset:** Vite (auto-detectado).
3. **Build command:** `npm run build` · **Output:** `dist`.
4. **Environment Variables:**
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. `vercel.json` ya incluye el rewrite SPA — refresh y deep-links funcionan.

```bash
npm install
npm run dev      # local en :5173
npm run build    # genera dist/
npm run preview  # sirve dist/ en :4173
```

## 9. Troubleshooting

| Síntoma | Causa probable | Fix |
|---|---|---|
| "Código institucional no encontrado" en login | RPC `get_email_by_code` no aplicada o profile inactivo | Ejecuta `0002_auth_link.sql` y revisa `profiles.active = true` |
| Activación falla con "Profile not found for code/email" | El email tipeado no coincide con `profiles.email` | Pide al usuario el correo exacto registrado |
| "infinite recursion detected in policy" | Helpers RLS sin `SECURITY DEFINER` | Reaplica `0002_auth_link.sql` |
| Magic link redirige a `localhost` en producción | Site URL / Redirect URLs mal configuradas | Ajusta en Supabase → Auth → URL Configuration |
| 404 al refrescar `/admin/...` en Vercel | Falta rewrite SPA | Confirma que `vercel.json` exista en raíz |
| Build pasa pero el scanner no escribe | RLS bloquea insert en `attendance` | Verifica que el profesor tenga registro en `teacher_subjects` |

## 10. Regenerar tipos (opcional)

```bash
npx supabase gen types typescript --project-id <id> --schema public > src/types/db.ts
```
