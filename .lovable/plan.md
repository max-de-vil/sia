
# Fase B — Migración real a Supabase (Auth + Datos)

Reemplazar todos los mocks por Supabase real conservando intactos UI, layouts, scanner, dashboards, navegación y estilos.

## 1. Variables de entorno

`.env.example` y `.env.local` quedan así:

```
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

Se elimina `VITE_USE_SUPABASE` (ya no hay modo mock). `src/lib/supabase.ts` deja de exponer `SUPABASE_ENABLED` y exporta un `supabase` singleton listo para usar.

## 2. Ajustes mínimos al esquema (1 migración SQL)

El esquema actual usa `profiles.id = gen_random_uuid()` y se generó antes de activar Supabase Auth. Para enlazar limpiamente con `auth.users` sin romper FKs de `students/teachers`:

- Añadir columna `profiles.auth_user_id uuid unique references auth.users(id) on delete cascade`.
- Añadir columna `profiles.activated_at timestamptz`.
- Eliminar `profiles.password_hash` (las contraseñas viven solo en `auth.users`).
- Reescribir helpers RLS (`current_role`, `is_admin`, `current_teacher_id`, `current_student_id`) para resolver el profile vía `where auth_user_id = auth.uid()` en lugar de `id = auth.uid()`.
- Política de lectura pública mínima sobre `profiles` para permitir el lookup `code → email` durante login (solo expone `code`, `email`, `role`, `active`; el resto sigue protegido — se implementa con una **vista** `public.profile_lookup` con `security_invoker = off` y grant a `anon`).

Archivo: `supabase/migrations/0002_auth_link.sql`. `supabase/schema.sql` y `supabase/seed.sql` se actualizan en paralelo (seed deja de incluir password_hash y crea solo profiles "pendientes de activación" sin auth_user_id).

## 3. Configuración Supabase Auth (instrucciones para el usuario, no código)

Documentar en `SUPABASE_MIGRATION.md`:
- En el dashboard Supabase → Authentication → URL Configuration:
  - Site URL: dominio Vercel de producción.
  - Redirect URLs: `https://<dominio>/auth/callback`, `https://<dominio>/reset-password`, `http://localhost:5173/auth/callback`, `http://localhost:5173/reset-password`.
- Email templates de confirmación y recuperación (los default funcionan).

## 4. Capa de servicios — reescritura completa

Eliminar `src/mock/`, `src/services/authService.ts`, `adminService.ts`, `csvService.ts`, `studentService.ts`, `teacherService.ts` (los mocks). Renombrar `src/services/supabase/*` → `src/services/*` (ya existen como base async). Ajustes por servicio:

- **authService**: 
  - `loginWithCode(code, password)`: SELECT email FROM `profile_lookup` WHERE code → `supabase.auth.signInWithPassword({ email, password })`.
  - `startActivation(code, email)`: valida que existe profile con ese `code+email` y `auth_user_id IS NULL`, llama `supabase.auth.signUp({ email, password: tempRandom, options: { emailRedirectTo: '/auth/callback?flow=activate' } })`. Como Supabase requiere password en signUp, en lugar de eso se usa el flujo OTP: `supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: ... } })` para enviar magic link, y la contraseña se establece en el paso final con `updateUser({ password })`.
  - `completeActivation()`: ejecuta tras callback; hace UPDATE en `profiles` set `auth_user_id = auth.uid(), activated_at = now(), active = true` (vía RPC `link_profile_to_auth(code)` SECURITY DEFINER para evitar exposición de UPDATE público).
  - `requestPasswordReset(code)`: lookup email por code → `resetPasswordForEmail(email, { redirectTo: '/reset-password' })`.
  - `setNewPassword(newPwd)`: `updateUser({ password })` después de aterrizar en `/reset-password` con sesión recovery.
  - `getSession`, `onAuthStateChange`, `logout`.
- **studentService / teacherService / adminService**: ya están async contra Supabase; se ajustan firmas para usar `code` cuando la UI lo pide (las pantallas siguen pensando en "codigo institucional") añadiendo joins `profile:profiles(code, first_name, last_name_paternal, last_name_maternal, email)`.
- **csvService**: usa `importCsvRows` real. Para alumnos/profesores: inserta primero en `profiles` (sin `auth_user_id`), luego en `students`/`teachers`. Valida duplicados por unique constraints y reporta `inserted/skipped/errors` (ya implementado).

## 5. AuthContext

Reescribir `src/context/AuthContext.tsx`:

```ts
useEffect(() => {
  const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
    if (!session) { setUser(null); return; }
    // Lookup profile by auth_user_id (RLS-safe)
    loadAppUser(session.user.id).then(setUser);
  });
  supabase.auth.getSession().then(({ data }) => {
    if (data.session) loadAppUser(data.session.user.id).then(setUser);
    setLoading(false);
  });
  return () => sub.subscription.unsubscribe();
}, []);
```

`SessionUser` se mapea desde `profiles` (code, role, first_name+apellidos, email). `login()` llama a `authService.loginWithCode`; `logout()` llama a `supabase.auth.signOut()`. Sin tocar la UI del login.

## 6. Pantallas afectadas (solo cableado interno, cero cambios visuales)

- `/login`: cambia el handler `useAuth().login` (ya conectado).
- `/activar-cuenta`: el paso 1 dispara `startActivation`, paso 2 espera confirmación por email (muestra mensaje), paso 3 vive en `/auth/callback` que detecta sesión recovery/signup y muestra el form de contraseña usando los mismos componentes visuales.
- `/recuperar`: paso 1 → `requestPasswordReset(code)`. Crear nueva ruta **`/reset-password`** que reutiliza el mismo `glass-dark` y el form de "nueva contraseña" (copia visual del paso 3 de `/activar-cuenta`).
- `/auth/callback`: ruta pública nueva que detecta `type=signup` (activación) o `type=recovery` (reset), pide nueva contraseña, llama `completeActivation` o `setNewPassword`, redirige al dashboard correspondiente.
- 27 rutas de alumno/profesor/admin: cambian solo `useEffect + useState` (o `react-query`) para llamar a los nuevos servicios async. Sin cambios JSX salvo loaders/skeletons donde antes había datos síncronos (mismos componentes Skeleton ya presentes).
- **Scanner**: misma UI, pero el handler en `/profesor/clase/:clave` ahora llama `teacherService.findStudentByCode → isEnrolled → recordAttendance`, mostrando toasts reales de éxito/duplicado/no-inscrito.

## 7. Tipos TypeScript

Se mantiene `src/types/db.ts` (ya correcto). Se eliminan los tipos del mock (`Student`, `Teacher`, `Carrera`, etc. en `src/types/index.ts`) excepto `SessionUser` y `Role`. Servicios devuelven los `*Row` tipados.

## 8. Limpieza

Borrar:
- `src/mock/seed.ts`, `src/mock/store.ts`
- `src/services/authService.ts`, `adminService.ts`, `csvService.ts`, `studentService.ts`, `teacherService.ts` (los mocks).
- Mover `src/services/supabase/*` a `src/services/*`.
- Quitar bloque "Cuentas demo" del login (ya no aplica con Auth real). *Cambio visual mínimo — confirmar si quieres conservarlo apuntando a usuarios demo creados en Supabase.*

## 9. Validación

```
npm install
npm run dev       # smoke local con .env.local
npm run build     # debe pasar limpio
npm run preview   # deep-link a /reset-password OK
```

Checklist manual:
- Activar cuenta demo → recibe email → setea password → login OK.
- Login con código → redirige por rol.
- Recuperar password → email → /reset-password → login OK.
- Profesor escanea código → asistencia creada en Supabase, duplicado detectado por unique constraint.
- Admin importa CSV → registros visibles en Supabase, errores por fila.
- RLS: alumno solo ve sus materias/asistencias; profesor solo sus grupos; admin todo.
- Refresh de página mantiene sesión.

## 10. Riesgos y decisiones pendientes

- **Lookup `code → email` antes del login**: requiere exponer una vista pública `profile_lookup`. Alternativa más segura: RPC `get_email_by_code(code)` SECURITY DEFINER con rate-limit. **Propongo la RPC** — más estrecha y auditable.
- **CSV import desde el navegador**: con RLS activa, solo `admin` autenticado puede insertar en `profiles/students/teachers`. Si quieres bootstrap inicial (cuando aún no hay admin), debes crear el primer admin manualmente en Supabase y vincular su profile.
- **Magic link vs password en signUp**: el flujo "valida code+email → envía email → usuario crea contraseña" se implementa con OTP magic link + `updateUser({ password })` para no requerir contraseña en el paso 1. Si prefieres pedir la contraseña desde el inicio y enviar email de confirmación, se hace con `signUp({ email, password, options.emailRedirectTo })` — dime cuál.
- **Cuentas demo del login**: si quieres conservarlas, se crean manualmente en Supabase y se documenta. Si no, se elimina el `<details>` del LoginPage (único cambio visual del plan).

---

¿Procedo? Si sí, dime también:
1. RPC `get_email_by_code` (recomendado) **o** vista pública `profile_lookup`.
2. Activación con **OTP magic link + set password al final** (recomendado) **o** `signUp(password)` desde el paso 1.
3. ¿Conservar bloque "Cuentas demo" en login?
