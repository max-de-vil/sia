-- =========================================================================
-- 0012_lock_down_enumeration_rpcs.sql
-- Cierra acceso público a RPCs que permitían enumeración de usuarios.
-- Las funciones siguen existiendo y son invocables vía SERVICE ROLE desde
-- la Edge Function `auth-resolve` (que aplica rate limiting y respuestas
-- uniformes).
-- =========================================================================

revoke execute on function public.get_email_by_code(text) from anon, authenticated, public;
revoke execute on function public.get_masked_email_by_code(text) from anon, authenticated, public;

-- service_role mantiene acceso por defecto. Reafirmamos explícitamente.
grant execute on function public.get_email_by_code(text) to service_role;
grant execute on function public.get_masked_email_by_code(text) to service_role;
