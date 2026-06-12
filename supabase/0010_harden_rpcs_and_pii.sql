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
-- A2) Restringir PII en profiles y teachers + vista pública sin email.
-- =========================================================================

-- Vista de directorio: id, code, role, nombres, flag activated. SIN email.
drop view if exists public.v_directory_public;
create view public.v_directory_public as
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

-- profiles: lectura SOLO para el propio usuario o staff (admin/control).
-- Esto cierra la fuga masiva de correos a alumnos y profesores.
drop policy if exists profiles_auth_read on public.profiles;
drop policy if exists profiles_self_or_staff_read on public.profiles;
create policy profiles_self_or_staff_read on public.profiles for select
  using (
    auth_user_id = auth.uid()
    or public.is_staff_read()
  );

-- teachers: lectura para staff y para el propio profesor (necesita su row).
-- El catálogo público de profesores se accede vía v_directory_public.
drop policy if exists teachers_read on public.teachers;
create policy teachers_read on public.teachers for select
  using (
    public.is_staff_read()
    or profile_id = public.current_profile_id()
    or public.current_role() = 'teacher'  -- profesor ve sus colegas (sin email)
  );
-- Nota: la columna sensible (email) NO está en teachers; vive en profiles, ya
-- restringido arriba. teachers solo expone department/status — no PII.
