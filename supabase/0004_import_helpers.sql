-- =========================================================================
-- 0004_import_helpers.sql
-- RPCs server-side para importación robusta de alumnos/profesores/materias.
-- Garantiza que SIEMPRE se cree el registro relacionado (students/teachers)
-- y que las materias queden vinculadas con teacher_id y group_id correctos.
-- =========================================================================

-- -------------------------------------------------------------------------
-- upsert_student: profile + students en una sola transacción.
-- Si el profile ya existe (por code o email), lo actualiza y crea/actualiza
-- el registro en students. Idempotente.
-- -------------------------------------------------------------------------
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
  p_status text
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_profile_id uuid;
  v_student_id uuid;
  v_career_id  uuid;
  v_group_id   uuid;
begin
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

  -- profile upsert (por code)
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

  -- students upsert (un solo registro por profile)
  insert into public.students (profile_id, career_id, group_id, semester, shift, status)
  values (v_profile_id, v_career_id, v_group_id, p_semester, p_shift, coalesce(p_status, 'active'))
  on conflict (profile_id) do update
    set career_id = excluded.career_id,
        group_id  = excluded.group_id,
        semester  = excluded.semester,
        shift     = excluded.shift,
        status    = excluded.status
  returning id into v_student_id;

  return v_student_id;
end $$;

revoke all on function public.upsert_student(text,text,text,text,text,text,text,int,shift_enum,text) from public;
grant execute on function public.upsert_student(text,text,text,text,text,text,text,int,shift_enum,text) to authenticated;

-- -------------------------------------------------------------------------
-- upsert_teacher: profile + teachers idempotente.
-- -------------------------------------------------------------------------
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

-- -------------------------------------------------------------------------
-- upsert_subject: vincula correctamente teacher_id y group_id por código/nombre.
-- -------------------------------------------------------------------------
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
      raise exception 'Profesor no encontrado: % (¿está registrado en teachers?)', p_teacher_code;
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

-- -------------------------------------------------------------------------
-- Backfill: para cualquier profile rol student/teacher sin registro
-- relacionado, devuelve el listado como ayuda diagnóstica.
-- (No auto-crea porque students requiere career_id/group_id obligatorios.)
-- -------------------------------------------------------------------------
create or replace view public.orphan_profiles as
  select p.id, p.code, p.email, p.role
    from public.profiles p
    left join public.students s on s.profile_id = p.id
    left join public.teachers t on t.profile_id = p.id
   where (p.role = 'student' and s.id is null)
      or (p.role = 'teacher' and t.id is null);

grant select on public.orphan_profiles to authenticated;
