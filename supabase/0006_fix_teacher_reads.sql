-- =========================================================================
-- 0006_fix_teacher_reads.sql
-- Asegura que el profesor pueda LEER:
--   * los alumnos inscritos en sus materias (students)
--   * las inscripciones de sus materias (enrollments)
--   * las asistencias de sus materias (attendances)
--
-- Síntoma corregido: el dashboard "Mis clases" mostraba 0 alumnos y
-- estadísticas vacías porque la política students_self comparaba
-- profile_id contra auth.uid() (FK a auth.users), no contra el id real
-- del profile vinculado vía auth_user_id (introducido en 0002).
--
-- Ejecuta en el SQL Editor DESPUÉS de 0002_auth_link.sql.
-- Es idempotente: puede aplicarse sobre 0005 sin romper nada.
-- =========================================================================

-- Reaseguramos los helpers (mismo cuerpo que 0002, idempotente).
create or replace function public.current_profile_id()
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.profiles where auth_user_id = auth.uid() limit 1;
$$;

create or replace function public.current_role()
returns role_enum language sql stable security definer set search_path = public as $$
  select role from public.profiles where auth_user_id = auth.uid() limit 1;
$$;

create or replace function public.current_teacher_id()
returns uuid language sql stable security definer set search_path = public as $$
  select t.id from public.teachers t
    join public.profiles p on p.id = t.profile_id
   where p.auth_user_id = auth.uid()
   limit 1;
$$;

create or replace function public.current_student_id()
returns uuid language sql stable security definer set search_path = public as $$
  select s.id from public.students s
    join public.profiles p on p.id = s.profile_id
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

-- students: el alumno se ve a sí mismo; el profesor ve a TODOS los alumnos
-- (lo necesita para el dashboard, listas y vinculación QR); admin ve todo.
drop policy if exists students_self on public.students;
create policy students_self on public.students for select
  using (
    profile_id = public.current_profile_id()
    or public.is_admin()
    or public.current_role() = 'teacher'
  );

-- profiles: lectura para autenticados (necesario para mapear student_id → code
-- en el frontend; las columnas sensibles ya no incluyen password_hash).
drop policy if exists profiles_self_select on public.profiles;
drop policy if exists profiles_auth_read on public.profiles;
create policy profiles_auth_read on public.profiles for select
  using (auth.role() = 'authenticated');

-- enrollments: profesor ve las inscripciones de sus materias; alumno las suyas.
drop policy if exists enrollments_read on public.enrollments;
create policy enrollments_read on public.enrollments for select using (
  public.is_admin()
  or student_id = public.current_student_id()
  or exists (
    select 1 from public.subjects s
    where s.id = enrollments.subject_id
      and s.teacher_id = public.current_teacher_id()
  )
);

-- enrollments: el profesor puede vincular alumnos a sus materias (modo QR).
drop policy if exists enrollments_teacher_write on public.enrollments;
create policy enrollments_teacher_write on public.enrollments for insert
  with check (
    public.is_admin()
    or exists (
      select 1 from public.subjects s
      where s.id = enrollments.subject_id
        and s.teacher_id = public.current_teacher_id()
    )
  );

-- attendances: profesor ve las de sus materias.
drop policy if exists attendances_read on public.attendances;
create policy attendances_read on public.attendances for select using (
  public.is_admin()
  or student_id = public.current_student_id()
  or registered_by = public.current_teacher_id()
  or exists (
    select 1 from public.subjects s
    where s.id = attendances.subject_id
      and s.teacher_id = public.current_teacher_id()
  )
);
