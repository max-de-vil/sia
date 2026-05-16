-- =========================================================================
-- 0005_fix_students_self_rls.sql
-- Corrige la política RLS `students_self` que comparaba `profile_id`
-- (FK a profiles.id) contra `auth.uid()` (FK a auth.users.id). Tras la
-- migración 0002, los perfiles se vinculan vía `auth_user_id`, por lo que
-- la comparación anterior nunca era verdadera para alumnos y el frontend
-- recibía una lista vacía → credencial / perfil vacíos.
--
-- Ejecuta en el SQL Editor de Supabase DESPUÉS de 0002_auth_link.sql.
-- =========================================================================

drop policy if exists students_self on public.students;
create policy students_self on public.students for select
  using (
    profile_id = public.current_profile_id()
    or public.is_admin()
    or public.current_role() = 'teacher'
  );

-- (Opcional, por consistencia) Reescribimos teachers_read para usar el
-- helper, aunque la versión actual ya funciona porque permite a cualquier
-- autenticado leer. No cambia comportamiento.
