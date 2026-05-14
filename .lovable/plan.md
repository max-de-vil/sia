
# Sistema de Control de Asistencia Académica — Plan

## Nota importante sobre el stack

Tu brief pide **Vite + React Router DOM puro y prohíbe TanStack**, pero los proyectos de Lovable se generan **obligatoriamente sobre TanStack Start** y el framework base no se puede cambiar. Para no bloquear el trabajo, propongo:

- Usar **TanStack Router en modo SPA** (file-based routing en `src/routes/`), **sin SSR, sin server functions, sin Lovable Cloud, sin backend**.
- El resultado es funcionalmente equivalente a un Vite SPA: 100% client-side, con `localStorage` para "sesión", mocks locales, y listo para Vercel + Supabase manual.
- Cuando bajes el repo y quieras migrar a `react-router-dom` puro, el cambio es mecánico (los componentes de página son iguales, solo se reemplazan `createFileRoute` y `<Link>` por `Route`/`Link` de RRD). Documentaré esto en el README.

Si esto no es aceptable, dímelo y paramos antes de construir.

## Decisiones por defecto (porque saltaste las preguntas)

- **Entrega por fases** (la app es enorme; entregarla de un golpe sacrifica calidad).
- **Credenciales demo precargadas:**
  - Alumno: `A1001` / `123456`
  - Profesor: `P201` / `123456`
  - Admin: `ADMIN` / `admin123`

## Arquitectura

```text
src/
  routes/                 file-based SPA routes (TanStack Router, sin SSR)
    __root.tsx            shell + providers (theme, auth, toaster)
    index.tsx             redirige a /login o al dashboard según rol
    login.tsx
    activar-cuenta.tsx
    recuperar.tsx
    alumno/               layout + dashboard, credencial, calendario, historial, perfil
    profesor/             layout + dashboard, calendario, clase/$id (escáner), manual, grupos
    admin/                layout + dashboard, usuarios, carreras, grupos, materias, horarios, importar, stats
  components/
    ui/                   shadcn
    layout/               Sidebar, Topbar, RoleGuard, ThemeToggle
    auth/                 LoginCard, ActivationForm, RecoverForm
    common/               StatCard, EmptyState, SkeletonX, ProgressBar, Badge
    attendance/           Scanner, ScannerOverlay, AttendanceList, RuleLegend
    credential/           DigitalCard, BarcodeView, QrView, BrightnessButton
    csv/                  CsvDropzone, CsvPreviewTable, TemplateDownloads
  context/                AuthContext, ThemeContext
  hooks/                  useAuth, useScanner, useBrightness, useCsvImport
  services/               authService, studentService, teacherService, adminService,
                          attendanceService, csvService — todos contra mock/, listos
                          para reemplazar con Supabase
  mock/                   alumnos, profesores, materias, horarios, asistencias,
                          carreras, grupos, sesiones; persistencia en localStorage
  types/                  User, Role, Student, Teacher, Subject, Schedule, Attendance...
  utils/                  attendanceRules, dateFmt, csvTemplates, idCodes
  styles.css              tokens (negro/blanco/gris/dorado), Montserrat global
```

## Identidad visual

- **Montserrat global** vía Google Fonts en el HTML head + `font-family` en `body`.
- Tokens en `src/styles.css` (oklch): `--background`, `--foreground`, `--muted`, `--border`, `--primary` (negro institucional), `--accent` (dorado), `--gold`, `--gold-foreground`. Dark mode con logo blanco.
- Login: imagen Cloudinary como `<img>` fullscreen + overlay `bg-black/55` + tarjeta glass (`backdrop-blur-xl bg-white/10 border-white/15`), logo blanco centrado, animaciones Framer Motion.
- Sidebar/dashboards: logo full color (light) / blanco (dark), bordes `rounded-2xl`, sombras suaves, jerarquía tipo Apple Education.

## Lógica de negocio (mock)

- **Reglas de asistencia** (`utils/attendanceRules.ts`): `≥80%` ordinario (verde), `65–79%` extraordinario (amarillo), `<65%` sin derecho (rojo). Usado en barras, badges y alertas de riesgo.
- **Auth mock** en `localStorage`: `auth.session = { code, role, name }`. RoleGuard por layout.
- **Activación de cuenta**: paso 1 valida `código + correo` contra mock; paso 2 (mismo flujo en pantalla) crea contraseña. Wording exacto: "Activación de cuenta", "Se ha enviado un correo de activación", "Cuenta activada exitosamente".
- **Recuperar contraseña**: ingresar código → validación mock → confirmación.
- **Vinculación**: profesor activa modo, alumno escanea una vez; el `studentService` agrega la materia al alumno en mock.
- **QR/Barcode estáticos**: contienen únicamente el código institucional (sin token, sin timestamp).

## Escáner real

- Librería: **`html5-qrcode`** (soporta QR + Code128/EAN + cámara móvil y desktop).
- `Scanner.tsx` monta `Html5Qrcode` con `facingMode: environment`, escaneo continuo, debounce por código para evitar duplicados, beep + toast al registrar, contador en vivo, lista lateral, línea animada (Framer Motion), botón finalizar.
- Validaciones: alumno existe, pertenece a la materia (excepto en modo vinculación), no duplicado en la sesión.
- Manejo de errores: permisos denegados, sin cámara, código no reconocido, alumno no inscrito → toasts elegantes.

## Importación CSV

- **PapaParse** con dropzone.
- Flujo: subir → preview tabla con primeras 50 filas → validar headers requeridos por entidad → marcar filas inválidas → confirmar → escribir en mock + persistir `localStorage`.
- **Plantillas descargables** generadas en cliente (Blob CSV) para: `alumnos`, `profesores`, `materias`, `horarios`, `grupos`, `carreras` con exactamente las columnas que listaste.

## Fases de entrega

1. **Fase 1 — Cimientos + Alumno**
   - Stack base, Montserrat, tokens, dark mode, sidebar colapsable, RoleGuard.
   - Login (con imagen + glass), Activar cuenta, Recuperar.
   - Mock data completa + services desacoplados.
   - Dashboard alumno: resumen, % global, materias, próximas clases, calendario semanal, historial, perfil, credencial digital con QR + barcode + botón brillo máximo.

2. **Fase 2 — Profesor + Escáner real**
   - Dashboard profesor, agenda semanal, vista clase.
   - `html5-qrcode` integrado: pase de lista en tiempo real.
   - Modo vinculación.
   - Edición manual de asistencia con filtros.

3. **Fase 3 — Administrador + CSV**
   - Dashboard admin, CRUD mock de usuarios/carreras/grupos/materias/horarios.
   - Importación CSV con PapaParse + preview + validación.
   - Plantillas descargables.
   - Estadísticas (Recharts).

4. **Fase 4 — Pulido**
   - Skeletons, empty states, toasts (sonner), animaciones de transición de página, gráficas, badges, accesibilidad (focus rings, aria), QA responsive en móvil/tablet/desktop, README + `.env.example`.

## Entregables fijos

- `.env.example` con solo `VITE_SUPABASE_URL=` y `VITE_SUPABASE_ANON_KEY=`.
- `README.md` con instalación, `npm run dev`, deploy Vercel, estructura, guía de migración a Supabase reemplazando los `services/`.

## Detalles técnicos

- Dependencias nuevas a instalar: `html5-qrcode`, `papaparse` (+ `@types/papaparse`), `framer-motion` (si no está), `recharts`. Todas compatibles con bundler del template.
- Persistencia mock: `localStorage` con namespacing `uni.attn.*`; helper `mockStore` para hidratar al boot.
- Las páginas se construyen como componentes puros; los `createFileRoute` solo envuelven un `component:` — facilita futura migración a RRD.

¿Apruebas el plan (incluido el uso de TanStack Router en modo SPA como única vía viable dentro de Lovable)?
