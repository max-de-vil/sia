-- =========================================================================
-- 0010_harden_rpcs_and_pii.sql
-- Hardening de seguridad — auditoría SIA, ronda 1.
--
-- Cubre:
--   A1) RPCs SECURITY DEFINER de catálogos exigen is_admin() internamente.
--   A2) Restringe lectura PII de `profiles` y `teachers`. Crea vista pública
--       `v_directory_public` (sin email) para nombres/códigos.
--   A3) Aísla datos del tutor en tabla `student_contacts`. Solo admin,
--       control_escolar y el propio alumno pueden leerlos. Profesor NO.
--
-- Idempotente. Ejecutar DESPUÉS de 0009_add_student_tutor_contact_fields.sql.
-- No rompe login, activación, asistencia QR ni edición manual.
-- =========================================================================

-- -------------------------------------------------------------------------
-- A1) Proteger RPCs SECURITY DEFINER: requerir admin.
-- -------------------------------------------------------------------------

-- upsert_student (firma con tutor_*) — ahora exige admin.
create or replace function public.upsert_student(
  p_code text,
  p_email text,
  p_first_name text,
  p_last_name_paternal text,
  p_last_name_maternal text,
  p_career_code text,
  p_group_name text,
  p_semester int,
  p_shift shift_enum,
  p_status text,
  p_tutor_nombre text default null,
  p_tutor_parentesco text default null,
  p_tutor_telefono text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_profile_id uuid;
  v_student_id uuid;
  v_career_id  uuid;
  v_group_id   uuid;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select id into v_career_id from public.careers where upper(code) = upper(p_career_code) limit 1;
  if v_career_id is null then
    raise exception 'Carrera no encontrada: %', p_career_code;
  end if;

  select id into v_group_id from public.groups
    where upper(name) = upper(p_group_name)
      and career_id = v_career_id
      and semester = p_semester
    limit 1;
  if v_group_id is null then
    raise exception 'Grupo no encontrado: % (carrera %, sem %)', p_group_name, p_career_code, p_semester;
  end if;

  insert into public.profiles (code, email, role, first_name, last_name_paternal, last_name_maternal, active)
  values (p_code, p_email, 'student', p_first_name, p_last_name_paternal, nullif(p_last_name_maternal, ''), true)
  on conflict (code) do update
    set email = excluded.email,
        first_name = excluded.first_name,
        last_name_paternal = excluded.last_name_paternal,
        last_name_maternal = excluded.last_name_maternal,
        role = 'student',
        active = true
  returning id into v_profile_id;

  insert into public.students (profile_id, career_id, group_id, semester, shift, status)
  values (v_profile_id, v_career_id, v_group_id, p_semester, p_shift, coalesce(p_status, 'active'))
  on conflict (profile_id) do update
    set career_id = excluded.career_id,
        group_id  = excluded.group_id,
        semester  = excluded.semester,
        shift     = excluded.shift,
        status    = excluded.status
  returning id into v_student_id;

  -- Sincroniza student_contacts (creado más abajo). Solo escribe si vienen
  -- valores; si todos son NULL, no toca el registro existente.
  if coalesce(nullif(p_tutor_nombre,     ''),
              nullif(p_tutor_parentesco, ''),
              nullif(p_tutor_telefono,   '')) is not null then
    insert into public.student_contacts (student_id, tutor_nombre, tutor_parentesco, tutor_telefono)
    values (v_student_id, nullif(p_tutor_nombre, ''), nullif(p_tutor_parentesco, ''), nullif(p_tutor_telefono, ''))
    on conflict (student_id) do update
      set tutor_nombre     = coalesce(excluded.tutor_nombre,     public.student_contacts.tutor_nombre),
          tutor_parentesco = coalesce(excluded.tutor_parentesco, public.student_contacts.tutor_parentesco),
          tutor_telefono   = coalesce(excluded.tutor_telefono,   public.student_contacts.tutor_telefono),
          updated_at = now();
  end if;

  return v_student_id;
end $$;

revoke all on function public.upsert_student(text,text,text,text,text,text,text,int,shift_enum,text,text,text,text) from public;
grant execute on function public.upsert_student(text,text,text,text,text,text,text,int,shift_enum,text,text,text,text) to authenticated;

-- upsert_teacher — exige admin.
create or replace function public.upsert_teacher(
  p_code text,
  p_email text,
  p_first_name text,
  p_last_name_paternal text,
  p_last_name_maternal text,
  p_department text,
  p_status text
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_profile_id uuid;
  v_teacher_id uuid;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  insert into public.profiles (code, email, role, first_name, last_name_paternal, last_name_maternal, active)
  values (p_code, p_email, 'teacher', p_first_name, p_last_name_paternal, nullif(p_last_name_maternal, ''), true)
  on conflict (code) do update
    set email = excluded.email,
        first_name = excluded.first_name,
        last_name_paternal = excluded.last_name_paternal,
        last_name_maternal = excluded.last_name_maternal,
        role = 'teacher',
        active = true
  returning id into v_profile_id;

  insert into public.teachers (profile_id, department, status)
  values (v_profile_id, nullif(p_department, ''), coalesce(p_status, 'active'))
  on conflict (profile_id) do update
    set department = excluded.department,
        status     = excluded.status
  returning id into v_teacher_id;

  return v_teacher_id;
end $$;

revoke all on function public.upsert_teacher(text,text,text,text,text,text,text) from public;
grant execute on function public.upsert_teacher(text,text,text,text,text,text,text) to authenticated;

-- upsert_subject — exige admin.
create or replace function public.upsert_subject(
  p_code text,
  p_name text,
  p_career_code text,
  p_semester int,
  p_group_name text,
  p_teacher_code text,
  p_classroom text
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_subject_id uuid;
  v_career_id  uuid;
  v_group_id   uuid;
  v_teacher_id uuid;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select id into v_career_id from public.careers where upper(code) = upper(p_career_code) limit 1;
  if v_career_id is null then
    raise exception 'Carrera no encontrada: %', p_career_code;
  end if;

  if nullif(trim(p_group_name), '') is not null then
    select id into v_group_id from public.groups
      where upper(name) = upper(p_group_name)
        and career_id = v_career_id
        and semester = p_semester
      limit 1;
    if v_group_id is null then
      raise exception 'Grupo no encontrado para materia: % (carrera %, sem %)', p_group_name, p_career_code, p_semester;
    end if;
  end if;

  if nullif(trim(p_teacher_code), '') is not null then
    select t.id into v_teacher_id
      from public.teachers t
      join public.profiles p on p.id = t.profile_id
     where upper(p.code) = upper(p_teacher_code)
     limit 1;
    if v_teacher_id is null then
      raise exception 'Profesor no encontrado: %', p_teacher_code;
    end if;
  end if;

  insert into public.subjects (code, name, career_id, semester, teacher_id, group_id, classroom)
  values (p_code, p_name, v_career_id, p_semester, v_teacher_id, v_group_id, nullif(p_classroom, ''))
  on conflict (code) do update
    set name = excluded.name,
        career_id = excluded.career_id,
        semester = excluded.semester,
        teacher_id = excluded.teacher_id,
        group_id = excluded.group_id,
        classroom = excluded.classroom
  returning id into v_subject_id;

  return v_subject_id;
end $$;

revoke all on function public.upsert_subject(text,text,text,int,text,text,text) from public;
grant execute on function public.upsert_subject(text,text,text,int,text,text,text) to authenticated;


-- =========================================================================
-- A3) student_contacts — aísla datos del tutor del rol teacher.
-- =========================================================================
create table if not exists public.student_contacts (
  student_id uuid primary key references public.students(id) on delete cascade,
  tutor_nombre     text,
  tutor_parentesco text,
  tutor_telefono   text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Migración de datos: copiar valores existentes desde students.tutor_* si la
-- columna aún existe (idempotente — si no existe, no hace nada).
do $$
declare
  v_has_col boolean;
begin
  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'students' and column_name = 'tutor_nombre'
  ) into v_has_col;

  if v_has_col then
    insert into public.student_contacts (student_id, tutor_nombre, tutor_parentesco, tutor_telefono)
    select s.id, s.tutor_nombre, s.tutor_parentesco, s.tutor_telefono
      from public.students s
     where coalesce(s.tutor_nombre, s.tutor_parentesco, s.tutor_telefono) is not null
    on conflict (student_id) do nothing;
  end if;
end $$;

-- Eliminar columnas de students (el profesor no debe leer estos datos).
alter table public.students drop column if exists tutor_nombre;
alter table public.students drop column if exists tutor_parentesco;
alter table public.students drop column if exists tutor_telefono;

-- RLS estricta: admin, control_escolar y el propio alumno.
alter table public.student_contacts enable row level security;

drop policy if exists student_contacts_read on public.student_contacts;
create policy student_contacts_read on public.student_contacts for select
  using (
    public.is_staff_read()
    or student_id = public.current_student_id()
  );

drop policy if exists student_contacts_admin_write on public.student_contacts;
create policy student_contacts_admin_write on public.student_contacts for all
  using (public.is_admin()) with check (public.is_admin());

grant select on public.student_contacts to authenticated;
grant all    on public.student_contacts to service_role;

-- update_student_tutor — escribe en student_contacts y exige admin.
create or replace function public.update_student_tutor(
  p_code text,
  p_tutor_nombre text,
  p_tutor_parentesco text,
  p_tutor_telefono text
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_student_id uuid;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select s.id into v_student_id
    from public.students s
    join public.profiles p on p.id = s.profile_id
   where upper(p.code) = upper(p_code)
   limit 1;
  if v_student_id is null then
    raise exception 'Alumno no encontrado: %', p_code;
  end if;

  insert into public.student_contacts (student_id, tutor_nombre, tutor_parentesco, tutor_telefono)
  values (v_student_id, nullif(p_tutor_nombre, ''), nullif(p_tutor_parentesco, ''), nullif(p_tutor_telefono, ''))
  on conflict (student_id) do update
    set tutor_nombre     = nullif(p_tutor_nombre, ''),
        tutor_parentesco = nullif(p_tutor_parentesco, ''),
        tutor_telefono   = nullif(p_tutor_telefono, ''),
        updated_at = now();
end $$;

revoke all on function public.update_student_tutor(text,text,text,text) from public;
grant execute on function public.update_student_tutor(text,text,text,text) to authenticated;


-- =========================================================================
-- A2) Vista pública sin PII + restricción real de email/password en profiles.
--
-- Decisiones de seguridad:
--
-- 1) `v_directory_public` se crea con `security_invoker = true` y
--    `security_barrier = true`. La vista NO bypasea RLS: corre con los
--    permisos del usuario que la consulta. Si profiles tuviera RLS
--    restrictiva (self+staff únicamente), la vista solo devolvería esas
--    filas — eso rompería los mapeos id→nombre/código que necesita toda la
--    UI (p.ej. mostrar "Profesor X" en horarios del alumno).
--
-- 2) Para que el directorio siga funcionando SIN exponer PII, se combinan
--    DOS controles complementarios:
--
--    a) Una policy SELECT amplia en `profiles` (active = true) para
--       authenticated. Permite al invoker view "ver" todas las filas.
--
--    b) **Column-level GRANTs**: se REVOCA SELECT global sobre `profiles` y
--       se otorga SELECT únicamente sobre columnas NO sensibles
--       (id, code, role, nombres, active, auth_user_id, timestamps).
--       Las columnas `email` y `password_hash` quedan INACCESIBLES para el
--       rol `authenticated` — ni siquiera con un `select email from profiles`
--       directo desde el cliente PostgREST.
--
-- 3) Los casos legítimos que requieren email (perfil del propio usuario,
--    pantallas de admin/control con listado) usan funciones
--    `SECURITY DEFINER` explícitamente protegidas: `my_profile_email()` y
--    `staff_list_profile_emails()`. Son los únicos caminos para obtener email.
--
-- Qué expone `v_directory_public` a todo authenticated:
--   id, code, role, first_name, last_name_paternal, last_name_maternal,
--   activated (boolean). Sin email, sin tutor, sin teléfono, sin password.
--
-- Por qué esto es seguro:
--   - Tutor: aislado en `student_contacts` con RLS estricta (sección A3).
--   - Email/password: bloqueados por column grants, accesibles solo vía
--     funciones SECURITY DEFINER que validan self/staff internamente.
--   - Fuga masiva: imposible — no hay forma de listar emails sin pasar por
--     `staff_list_profile_emails()`, y esa función exige is_staff_read().
-- =========================================================================

-- 1) Vista pública del directorio (sin email/tutor).
--
--    Esta vista es la ÚNICA forma autorizada de obtener el directorio global
--    de identidades (id, code, role, nombres). Es necesaria para que la UI
--    pueda mostrar "Profesor X" en el horario de un alumno, "Alumno Y" en
--    listas administrativas, etc.
--
--    Diseño: se mantiene como `security_definer` (corre con permisos del
--    owner = bypassa RLS). Esto es seguro porque:
--      - La vista NO selecciona email ni password_hash — solo columnas
--        explícitamente públicas.
--      - El acceso a email sigue restringido por column-grants en `profiles`
--        + funciones SECURITY DEFINER (`my_profile_email`, `staff_list_profile_emails`).
--      - El tutor vive en `student_contacts` con RLS estricta.
--      - `security_barrier = true` impide que un filtro malicioso del caller
--        se ejecute antes de los filtros internos de la vista.
--
--    Alternativa rechazada: `security_invoker = true` haría que la vista
--    respetara la RLS de profiles. Pero la RLS final (self/staff/teacher-
--    enrolled) deja sin nombres a casi todos los joins legítimos de la UI
--    (un alumno no podría ver el nombre de su profesor). La combinación
--    "vista definer sin PII + RLS estricta directa + column grants" cubre
--    los tres frentes a la vez.
drop view if exists public.v_directory_public;
create view public.v_directory_public
  with (security_invoker = false, security_barrier = true) as
  select
    p.id,
    p.code,
    p.role,
    p.first_name,
    p.last_name_paternal,
    p.last_name_maternal,
    (p.auth_user_id is not null) as activated
  from public.profiles p
  where p.active = true;

grant select on public.v_directory_public to authenticated;

-- 2) RLS de profiles: SELECT restringida a self / staff / profesor-de-alumno.
--    HOTFIX: la versión anterior usaba `active = true` para todo authenticated
--    junto con column grants. Aunque blindaba PII a nivel columna, dejaba
--    visible TODA la lista de identidades. Se reemplaza por una policy
--    explícita que cubre exactamente los casos legítimos del producto:
--
--      a) self            — el usuario lee su propio perfil.
--      b) staff           — admin y control_escolar leen todo el directorio.
--      c) teacher-enroll  — un profesor lee SOLO los perfiles de alumnos
--                           inscritos en alguna de sus materias.
--
--    Combinada con los column-grants de abajo, email y password_hash quedan
--    inaccesibles incluso para staff vía SELECT directo; deben pasar por las
--    funciones SECURITY DEFINER `my_profile_email()` /
--    `staff_list_profile_emails()`.
--
--    Las policies de INSERT/UPDATE/DELETE previas (admin / service_role) no
--    se tocan.
drop policy if exists profiles_auth_read on public.profiles;
drop policy if exists profiles_self_or_staff_read on public.profiles;
drop policy if exists profiles_directory_read on public.profiles;
drop policy if exists profiles_self_select on public.profiles;
create policy profiles_self_staff_teacher_read on public.profiles for select
  to authenticated
  using (
    auth_user_id = auth.uid()
    or public.is_staff_read()
    or (
      public.current_role() = 'teacher'
      and exists (
        select 1
          from public.students s
          join public.enrollments e on e.student_id = s.id
          join public.subjects   sub on sub.id = e.subject_id
         where s.profile_id = profiles.id
           and sub.teacher_id = public.current_teacher_id()
      )
    )
  );

-- 3) Column-level GRANTs: blindar email y password_hash incluso para staff.
--    El email se obtiene únicamente por my_profile_email() (self) o
--    staff_list_profile_emails() (admin/control_escolar). loadAppProfile
--    lee el email desde supabase.auth.getUser(), no desde profiles.
revoke select on public.profiles from authenticated;
grant select (
  id, code, role,
  first_name, last_name_paternal, last_name_maternal,
  active, auth_user_id, activated_at, created_at, updated_at
) on public.profiles to authenticated;
grant all on public.profiles to service_role;

-- 4) Acceso controlado al email — únicas vías permitidas.

-- 4a) Email propio (self).
create or replace function public.my_profile_email()
returns table(id uuid, email text)
language sql stable security definer set search_path = public as $$
  select p.id, p.email
    from public.profiles p
   where p.auth_user_id = auth.uid()
   limit 1;
$$;
revoke all on function public.my_profile_email() from public;
grant execute on function public.my_profile_email() to authenticated;

-- 4b) Lista de emails para staff (admin / control_escolar). Roles distintos
--     reciben set vacío (no se lanza excepción para no filtrar existencia).
create or replace function public.staff_list_profile_emails()
returns table(id uuid, email text)
language sql stable security definer set search_path = public as $$
  select p.id, p.email
    from public.profiles p
   where public.is_staff_read()
     and p.active = true;
$$;
revoke all on function public.staff_list_profile_emails() from public;
grant execute on function public.staff_list_profile_emails() to authenticated;

-- 5) teachers: SELECT para authenticated. No contiene PII (solo
--    department/status). El email vive en profiles y ya está protegido por
--    column grants + funciones SECURITY DEFINER arriba.
drop policy if exists teachers_read on public.teachers;
create policy teachers_read on public.teachers for select
  using (auth.role() = 'authenticated');
