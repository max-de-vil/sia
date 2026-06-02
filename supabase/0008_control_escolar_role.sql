-- =========================================================================
-- 0008_control_escolar_role.sql
-- Agrega el rol institucional `control_escolar` con permisos de LECTURA
-- global (alumnos, profesores, materias, grupos, carreras, horarios,
-- asistencias, enrollments). NO permite escritura.
--
-- Idempotente. Ejecutar DESPUÉS de 0007_fix_student_reads.sql.
-- =========================================================================

-- 1) Agregar valor al enum de roles.
do $$ begin
  alter type public.role_enum add value if not exists 'control_escolar';
exception when duplicate_object then null; end $$;

-- 2) Helper: ¿el usuario actual es control_escolar?
create or replace function public.is_control_escolar()
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where auth_user_id = auth.uid() and role = 'control_escolar'
  );
$$;

grant execute on function public.is_control_escolar() to anon, authenticated;

-- 3) Helper: ¿el usuario actual tiene rol "staff" institucional (admin o control)?
create or replace function public.is_staff_read()
returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or public.is_control_escolar();
$$;

grant execute on function public.is_staff_read() to anon, authenticated;

-- 4) Reafirmar is_admin (idempotencia para entornos donde 0006/0007 no
--    se hayan aplicado todavía).
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where auth_user_id = auth.uid() and role = 'admin'
  );
$$;

-- =========================================================================
-- POLICIES DE LECTURA AMPLIADAS PARA control_escolar
-- =========================================================================

-- careers
drop policy if exists careers_read on public.careers;
create policy careers_read on public.careers for select
  using (auth.role() = 'authenticated');

-- groups
drop policy if exists groups_read on public.groups;
create policy groups_read on public.groups for select
  using (auth.role() = 'authenticated');

-- profiles: ya autorizada para autenticados (0006). Reafirmar.
drop policy if exists profiles_auth_read on public.profiles;
create policy profiles_auth_read on public.profiles for select
  using (auth.role() = 'authenticated');

-- students: alumno se ve a sí mismo; staff (admin/control) y profesores ven todo.
drop policy if exists students_self on public.students;
create policy students_self on public.students for select
  using (
    profile_id = public.current_profile_id()
    or public.is_staff_read()
    or public.current_role() = 'teacher'
  );

-- teachers: lectura para autenticados (catálogo institucional no sensible).
drop policy if exists teachers_read on public.teachers;
create policy teachers_read on public.teachers for select
  using (auth.role() = 'authenticated');

-- subjects: admin/control todo; profesor lo suyo; alumno lo cursado;
-- autenticado general (catálogo).
drop policy if exists subjects_read on public.subjects;
create policy subjects_read on public.subjects for select
  using (
    public.is_staff_read()
    or teacher_id = public.current_teacher_id()
    or id in (select public.current_student_subject_ids())
    or auth.role() = 'authenticated'
  );

-- schedules: autenticados.
drop policy if exists schedules_read on public.schedules;
create policy schedules_read on public.schedules for select
  using (auth.role() = 'authenticated');

-- enrollments: admin/control todo; alumno las suyas; profesor las de sus materias.
drop policy if exists enrollments_read on public.enrollments;
create policy enrollments_read on public.enrollments for select using (
  public.is_staff_read()
  or student_id = public.current_student_id()
  or subject_id in (
    select id from public.subjects
    where teacher_id = public.current_teacher_id()
  )
);

-- attendances: admin/control todo; alumno las suyas; profesor las de sus materias.
drop policy if exists attendances_read on public.attendances;
create policy attendances_read on public.attendances for select using (
  public.is_staff_read()
  or student_id = public.current_student_id()
  or registered_by = public.current_teacher_id()
  or subject_id in (
    select id from public.subjects
    where teacher_id = public.current_teacher_id()
  )
);

-- NOTA: NO se crean policies de INSERT/UPDATE/DELETE para control_escolar.
-- Su acceso es estrictamente de lectura.
