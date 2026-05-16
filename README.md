# SIA — Sistema Integral de Asistencia

SPA en **Vite + React 19 + react-router-dom** con **Supabase** (Auth + Postgres + RLS).
Sin TanStack, sin SSR, sin Lovable Cloud.

## Quick start

```bash
npm install
cp .env.example .env.local   # rellena VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY
npm run dev
```

Build de producción:

```bash
npm run build
npm run preview
```

## Setup completo

Ver [`SUPABASE_MIGRATION.md`](./SUPABASE_MIGRATION.md):

- Crear proyecto Supabase y aplicar SQL (`schema.sql`, `0002_auth_link.sql`).
- Configurar Site URL / Redirect URLs.
- Variables `.env.local`.
- Flujo de Auth (login, activación, reset).
- Deploy en Vercel.
- Troubleshooting.

## Stack

- React 19 + Vite 7 + react-router-dom 6
- TypeScript strict
- Tailwind CSS + shadcn/ui
- @supabase/supabase-js v2 (Auth + DB)
- framer-motion, recharts, sonner

## Estructura

```
src/
  routes/        # páginas (login, /alumno, /profesor, /admin, /auth/callback…)
  services/      # capa de datos (Supabase real)
  context/       # AuthContext
  components/    # UI compartida + Scanner
  lib/           # supabase client, dataStore (cache local hidratado por bootstrap)
  types/         # tipos del dominio + Supabase
supabase/
  schema.sql        # DDL base
  0002_auth_link.sql # vinculación con auth.users + RPCs
  seed.sql          # datos demo (opcional)
vercel.json      # SPA rewrites
```

## Deploy

Vercel: importar repo, preset Vite, env vars, deploy.
SPA rewrites incluidos en `vercel.json`.
