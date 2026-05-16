
# Auditoría técnica final — SCAA

> Veredicto: **el proyecto NO está listo** para los objetivos pedidos (Vite+React puro, sin TanStack, sin SSR, sin Lovable Cloud, conectado a Supabase). Cumple ~40%. Hay bloqueantes estructurales que deben resolverse **antes** de migrar mocks a Supabase.

---

## 1. Estado actual — resumen ejecutivo

| Requisito | Estado | Nota |
|---|---|---|
| React + Vite puro | ❌ NO | Es TanStack Start sobre Vite + Cloudflare plugin |
| Sin TanStack | ❌ NO | `@tanstack/react-router`, `@tanstack/react-start`, `@tanstack/router-plugin`, `@tanstack/react-query` instalados y en uso en **29 archivos** |
| Sin SSR | ❌ NO | `__root.tsx` define `shellComponent` con `<html>/<body>/<Scripts/>` (SSR shell). `src/server.ts` + `src/start.ts` activos |
| Sin Lovable Cloud | ⚠️ Parcial | No hay SDK Lovable Cloud, **pero** `vite.config.ts` depende de `@lovable.dev/vite-tanstack-config` y `@cloudflare/vite-plugin` (target Cloudflare Workers, no Vercel estático) |
| `react-router-dom` | ❌ NO instalado | Se usa `@tanstack/react-router` en su lugar |
| `@supabase/supabase-js` | ✅ Sí | v2.105.4 instalado |
| Servicios Supabase async | ✅ Sí | `src/services/supabase/*.ts` listos |
| Schema + seed SQL | ✅ Sí | `supabase/schema.sql` + `seed.sql` válidos |
| Pantallas usan Supabase | ❌ NO | **0 de 27** archivos importan de `@/services/supabase/*`. **27 archivos** siguen usando mocks |
| `.env` vars | ✅ Definidas | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_USE_SUPABASE` |
| Build Vercel | ⚠️ No estándar | Build sale para Cloudflare Workers (`wrangler.jsonc`), no SPA estática |

---

## 2. Dependencias — qué sobra y qué falta

**Sobran (incompatibles con "Vite+React puro SPA"):**
- `@tanstack/react-router`
- `@tanstack/react-start`
- `@tanstack/router-plugin`
- `@tanstack/react-query` (opcional mantener, pero no se usa hoy fuera del provider)
- `@cloudflare/vite-plugin`
- `@lovable.dev/vite-tanstack-config` (dependencia propietaria Lovable — viola "control total")
- `vite-tsconfig-paths` (lo inyecta el preset; quedaría huérfano tras quitarlo)

**Faltan:**
- `react-router-dom`

**OK (mantener):** react, react-dom, vite, @vitejs/plugin-react, @supabase/supabase-js, tailwindcss v4, radix-ui, framer-motion, html5-qrcode, papaparse, qrcode.react, react-barcode, recharts, sonner, zod, react-hook-form, lucide-react.

---

## 3. Mocks restantes — inventario completo

**Servicios mock activos (`src/services/`):** `authService.ts`, `studentService.ts`, `teacherService.ts`, `adminService.ts`, `csvService.ts` — los 5 siguen siendo síncronos sobre `localStorage`.

**Store mock:** `src/mock/store.ts`, `src/mock/seed.ts` — sigue siendo la fuente de verdad real de la app.

**Pantallas/contextos consumiendo mocks (27):**
- `src/context/AuthContext.tsx`
- Alumno: `alumno.index.tsx`, `alumno.materias.tsx`, `alumno.calendario.tsx`, `alumno.historial.tsx`, `alumno.credencial.tsx`, `alumno.perfil.tsx`
- Profesor: `profesor.index.tsx`, `profesor.clases.tsx`, `profesor.clase.$clave.tsx`, `profesor.calendario.tsx`, `profesor.grupos.tsx`, `profesor.manual.tsx`
- Admin: `admin.index.tsx`, `admin.usuarios.tsx`, `admin.materias.tsx`, `admin.carreras.tsx`, `admin.grupos.tsx`, `admin.horarios.tsx`, `admin.importar.tsx`, `admin.estadisticas.tsx`
- Auth: `login.tsx` (vía AuthContext), `recuperar.tsx`, `activar-cuenta.tsx`

**Pantallas que ya usan `@/services/supabase/*`:** **ninguna**.

**Flag `VITE_USE_SUPABASE`:** declarada en `lib/supabase.ts`, pero **ningún servicio la consulta** para alternar mock↔real. No hace nada hoy.

---

## 4. Schema Supabase — revisión

`supabase/schema.sql` y `seed.sql` revisados previamente: enums, 9 tablas, FKs, índices y RLS presentes. Observaciones:

- ✅ Estructura relacional coherente con `src/types/db.ts`.
- ⚠️ `password_hash` en texto plano para demo — documentado, aceptable solo en dev.
- ⚠️ Las RLS asumen futuro `profiles.id = auth.uid()`. Con login custom contra `profiles`, las políticas bloquearán lecturas autenticadas → en dev hay que **desactivar RLS** o migrar a Supabase Auth (ya documentado en `SUPABASE_MIGRATION.md` §7).
- ✅ Servicios async en `src/services/supabase/*` son correctos y mapean 1:1 con el schema.

---

## 5. Build / Vercel

- Scripts: `vite dev` / `vite build` ✅
- Pero `vite.config.ts` usa preset Cloudflare → emite Worker, no SPA estática plana en `dist/`. Vercel lo aceptaría como build, pero **no es portable** y depende de `@lovable.dev/*`.
- `wrangler.jsonc` presente → target real es Cloudflare Workers.
- No se puede declarar "build limpia para Vercel SPA" hasta migrar a Vite plain.

---

## 6. Checklist de migración final

### Fase A — Reestructurar a Vite + React Router puro (BLOQUEANTE)
- [ ] Reescribir `vite.config.ts` con `@vitejs/plugin-react` + `@tailwindcss/vite` solamente
- [ ] Eliminar `@lovable.dev/vite-tanstack-config`, `@cloudflare/vite-plugin`, `wrangler.jsonc`
- [ ] Desinstalar `@tanstack/react-router`, `@tanstack/react-start`, `@tanstack/router-plugin`
- [ ] Instalar `react-router-dom`
- [ ] Crear `index.html` + `src/main.tsx` + `src/App.tsx` con `<BrowserRouter>`
- [ ] Migrar las 27 rutas de `src/routes/*.tsx` (file-based) a `<Route>` JSX:
  - reemplazar `createFileRoute` → componente exportado
  - reemplazar `<Link to="/x">` de TanStack por `Link` de react-router-dom
  - reemplazar `Route.useParams()` por `useParams()`
  - reemplazar `useNavigate`, `useLocation` (imports)
- [ ] Borrar `src/routeTree.gen.ts`, `src/router.tsx`, `src/server.ts`, `src/start.ts`, `src/routes/__root.tsx`
- [ ] Mover meta tags a `index.html` (estático) o `react-helmet-async`
- [ ] Quitar `@tanstack/react-query` si no se usará (o mantener su provider en `App.tsx`)
- [ ] Crear `vercel.json` con rewrite SPA → `/index.html`

### Fase B — Migración mock → Supabase (una vez Fase A esté verde)
- [ ] `AuthContext` → usar `services/supabase/authService` (async login, setSession async)
- [ ] `login.tsx`, `recuperar.tsx`, `activar-cuenta.tsx`
- [ ] Alumno (6 pantallas) → `services/supabase/studentService`
- [ ] Profesor (6 pantallas) → `services/supabase/teacherService` (incluye escáner en `profesor.clase.$clave.tsx` con `recordAttendance` real)
- [ ] Admin (8 pantallas) → `services/supabase/adminService`
- [ ] Importar CSV → `services/supabase/csvService.importCsvRows`
- [ ] Convertir lecturas síncronas a `useEffect + useState` o `@tanstack/react-query` (si se conserva)
- [ ] Añadir estados de loading/skeleton y manejo de errores con `sonner`
- [ ] Borrar `src/services/{auth,student,teacher,admin,csv}Service.ts` mock
- [ ] Borrar `src/mock/store.ts`, `src/mock/seed.ts`
- [ ] Eliminar flag `VITE_USE_SUPABASE` (ya no hace falta)

### Fase C — Validación final
- [ ] `npm install` limpio
- [ ] `npm run dev` arranca sin warnings
- [ ] `npm run build` produce `dist/` plano
- [ ] `npm run preview` sirve SPA con deep-link OK
- [ ] Test manual de cada rol con credenciales seed
- [ ] Deploy Vercel preview con env vars

---

## 7. Riesgos detectados

1. **Trabajo grande**: migrar 27 archivos de TanStack Router a react-router-dom no es trivial; alto riesgo de regresiones de navegación.
2. **RLS rompe login custom**: comparar `password_hash` desde el cliente con RLS activa requiere policy `select` pública en `profiles` → expone hashes. Mitigación: migrar a Supabase Auth (recomendado) o Edge Function de login.
3. **Password en texto plano** en seed/profiles → no usar en prod.
4. **Sin Lovable Cloud preview**: tras eliminar el preset Lovable, el preview en lovable.dev puede dejar de funcionar. Si interesa mantener preview, decidir antes de Fase A.
5. **Sync→Async**: cambiar firmas de servicios romperá renders que hoy hacen `service.foo()` inline. Cada pantalla necesita refactor a estado/efecto.
6. **`og:image` en root** sobrescribe leaf — menor.

---

## 8. Recomendaciones antes de producción

- Decidir hoy: **(a)** mantener TanStack Start (renunciar al requisito "Vite puro") **vs (b)** migrar a Vite + react-router-dom (cumple requisito, ~1 día de trabajo).
- Migrar autenticación a **Supabase Auth** (`auth.signInWithPassword`) en lugar de comparar `password_hash` en cliente; alinear `profiles.id = auth.uid()` y habilitar RLS real.
- Generar tipos con `supabase gen types` en CI.
- Añadir `.env.local` a `.gitignore` (verificar).
- Configurar Vercel: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` + framework preset Vite.
- No deployar hasta completar Fases A+B; el estado actual mostraría datos mock en producción.

---

## 9. Próximo paso sugerido

Aprobar este plan y decidir **(a) vs (b)** en respuesta. Si eliges (b), el siguiente plan detallará la reescritura archivo por archivo de Fase A.
