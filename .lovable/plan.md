# Fix: rol Control Escolar cae en dashboard de alumno

## Causa raíz

`src/routes/login.tsx` define `dashboardPath(role)` con un `switch` incompleto: contempla `alumno`, `profesor`, `admin` y devuelve `/login` para cualquier otro valor. Cuando `AuthContext` resuelve correctamente `role = "control"` (mapeado desde `control_escolar`), el `nav()` post-login no encuentra destino válido y el usuario termina viendo el dashboard equivocado. El mismo helper se reutiliza en `handleLogoClick`, propagando el bug al click del logo.

El resto del flujo de roles (AuthContext → loadAppProfile → ROLE_MAP → Route guards en AppShell → redirect en `routes/index.tsx`) ya soporta `"control"` correctamente.

## Cambios

### 1. `src/routes/login.tsx`
Agregar el caso `control` en `dashboardPath`:

```ts
function dashboardPath(role?: string) {
  if (role === "alumno") return "/alumno";
  if (role === "profesor") return "/profesor";
  if (role === "control") return "/control";
  if (role === "admin") return "/admin";
  return "/login";
}
```

Esto arregla tanto la redirección post-login como el click del logo. No toca layout, estilos, video de fondo, ni lógica de auth.

### 2. `src/services/authService.ts` (defensa en profundidad)
Cambiar el fallback silencioso `ROLE_MAP[data.role] ?? "alumno"` para que loguee una advertencia cuando aparezca un rol desconocido del backend, evitando que un futuro rol nuevo vuelva a manifestarse como “usuario alumno fantasma”. El comportamiento por defecto (caer en `"alumno"`) se mantiene para no romper sesiones existentes; sólo se añade `console.warn`.

## Lo que NO se toca

- AuthContext, bootstrap, RLS, migraciones.
- Layouts/AppShell de alumno, profesor, admin, control.
- Rutas `/control/*` ni `controlService`.
- Video de fondo, estilos del login, branding.

## Verificación

1. Login con un perfil `role='control_escolar'` debe redirigir directamente a `/control` y mostrar el sidebar de Control Escolar.
2. Logins existentes de `alumno`, `profesor`, `admin` siguen yendo a sus rutas respectivas.
3. Click en el logo del login estando autenticado como `control` lleva a `/control`.
