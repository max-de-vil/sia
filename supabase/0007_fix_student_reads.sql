-- =========================================================================
-- 0007_fix_student_reads.sql
-- Corrige las lecturas del rol ALUMNO. Síntomas: "Mis materias" y
-- "Calendario" aparecen vacíos aunque enrollments/subjects/schedules
-- existen físicamente. Causa: las policies subjects_read y enrollments_read
-- dependen de subconsultas sobre tablas también protegidas por RLS; en
-- algunos escenarios eso devuelve 0 filas para el alumno.
--
-- Estrategia: introducimos un helper SECURITY DEFINER que devuelve los
-- subject_id en los que el alumno actual está inscrito, y reescribimos
-- subjects_read y schedules_read para usarlo (sin recursión RLS).
--
-- Idempotente. Ejecuta DESPUÉS de 0006_fix_teacher_reads.sql.
-- =========================================================================

-- Reaseguramos helpers base por si 0006 no se aplicó en este entorno.
create or replace function public.current_profile_id()
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.profiles where auth_user_id = auth.uid() limit 1;
$$;

create or replace function public.current_student_id()
returns uuid language sql stable security definer set search_path = public as $$
  select s.id from public.students s
    join public.profiles p on p.id = s.profile_id
   where p.auth_user_id = auth.uid()
   limit 1;
$$;

create or replace function public.current_teacher_id()
returns uuid language sql stable security definer set search_path = public as $$
  select t.id from public.teachers t
    join public.profiles p on p.id = t.profile_id
   where p.auth_user_id = auth.uid()
   limit 1;
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where auth_user_id = auth.uid() and role = 'admin'
  );
$$;

-- Helper: subject_ids del alumno actual (bypassa RLS gracias a SECURITY DEFINER).
create or replace function public.current_student_subject_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select e.subject_id
    from public.enrollments e
   where e.student_id = public.current_student_id();
$$;

grant execute on function public.current_student_subject_ids() to anon, authenticated;
grant execute on function public.current_student_id()          to anon, authenticated;
grant execute on function public.current_teacher_id()          to anon, authenticated;
grant execute on function public.current_profile_id()          to anon, authenticated;
grant execute on function public.is_admin()                    to anon, authenticated;

-- ---------------------------------------------------------------
-- subjects: lectura sin subconsulta a tablas RLS.
-- Admin: todo. Profesor: las suyas. Alumno: las que cursa (helper).
-- Autenticado general: lectura permitida (catálogo no sensible).
-- ---------------------------------------------------------------
drop policy if exists subjects_read on public.subjects;
create policy subjects_read on public.subjects for select
  using (
    public.is_admin()
    or teacher_id = public.current_teacher_id()
    or id in (select public.current_student_subject_ids())
    or auth.role() = 'authenticated'
  );

-- ---------------------------------------------------------------
-- schedules: lectura para cualquier autenticado (ya era así, lo
-- reafirmamos por idempotencia).
-- ---------------------------------------------------------------
drop policy if exists schedules_read on public.schedules;
create policy schedules_read on public.schedules for select
  using (auth.role() = 'authenticated');

-- ---------------------------------------------------------------
-- enrollments: el alumno ve las suyas; el profesor las de sus materias;
-- admin todo.
-- ---------------------------------------------------------------
drop policy if exists enrollments_read on public.enrollments;
create policy enrollments_read on public.enrollments for select using (
  public.is_admin()
  or student_id = public.current_student_id()
  or subject_id in (
    select id from public.subjects
    where teacher_id = public.current_teacher_id()
  )
);

-- ---------------------------------------------------------------
-- attendances: alumno ve las suyas; profesor las de sus materias.
-- ---------------------------------------------------------------
drop policy if exists attendances_read on public.attendances;
create policy attendances_read on public.attendances for select using (
  public.is_admin()
  or student_id = public.current_student_id()
  or registered_by = public.current_teacher_id()
  or subject_id in (
    select id from public.subjects
    where teacher_id = public.current_teacher_id()
  )
);
