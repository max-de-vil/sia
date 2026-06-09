-- =========================================================================
-- 0009_add_student_tutor_contact_fields.sql
-- Agrega datos opcionales de contacto de emergencia (tutor) al alumno.
-- Compatible con registros existentes (todas las columnas NULLABLE).
-- No altera relación profiles ↔ students ↔ auth.users ni el flujo de
-- activación de cuentas ni el registro de asistencia.
-- =========================================================================

alter table public.students
  add column if not exists tutor_nombre     text,
  add column if not exists tutor_parentesco text,
  add column if not exists tutor_telefono   text;

comment on column public.students.tutor_nombre     is 'Nombre del tutor o contacto de emergencia (opcional).';
comment on column public.students.tutor_parentesco is 'Parentesco del tutor (madre, padre, etc.). Opcional.';
comment on column public.students.tutor_telefono   is 'Teléfono de contacto del tutor. Opcional.';

-- RLS existente ya cubre lectura para admin/control/teacher y para el propio
-- alumno; no se requieren políticas adicionales. Solo admin puede modificar
-- (policy `students_admin` existente). Las columnas son opcionales y no
-- bloquean ningún flujo.

-- -------------------------------------------------------------------------
-- upsert_student: ahora acepta tutor_nombre, tutor_parentesco, tutor_telefono.
-- Mantiene compatibilidad: si el cliente no envía las columnas (NULL), se
-- conservan los valores previos (no se sobrescriben con NULL).
-- -------------------------------------------------------------------------
drop function if exists public.upsert_student(text,text,text,text,text,text,text,int,shift_enum,text);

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

  insert into public.students (
    profile_id, career_id, group_id, semester, shift, status,
    tutor_nombre, tutor_parentesco, tutor_telefono
  )
  values (
    v_profile_id, v_career_id, v_group_id, p_semester, p_shift, coalesce(p_status, 'active'),
    nullif(p_tutor_nombre, ''), nullif(p_tutor_parentesco, ''), nullif(p_tutor_telefono, '')
  )
  on conflict (profile_id) do update
    set career_id        = excluded.career_id,
        group_id         = excluded.group_id,
        semester         = excluded.semester,
        shift            = excluded.shift,
        status           = excluded.status,
        tutor_nombre     = coalesce(excluded.tutor_nombre,     public.students.tutor_nombre),
        tutor_parentesco = coalesce(excluded.tutor_parentesco, public.students.tutor_parentesco),
        tutor_telefono   = coalesce(excluded.tutor_telefono,   public.students.tutor_telefono)
  returning id into v_student_id;

  return v_student_id;
end $$;

revoke all on function public.upsert_student(text,text,text,text,text,text,text,int,shift_enum,text,text,text,text) from public;
grant execute on function public.upsert_student(text,text,text,text,text,text,text,int,shift_enum,text,text,text,text) to authenticated;

-- -------------------------------------------------------------------------
-- update_student_tutor: helper para edición manual desde el panel admin.
-- -------------------------------------------------------------------------
create or replace function public.update_student_tutor(
  p_code text,
  p_tutor_nombre text,
  p_tutor_parentesco text,
  p_tutor_telefono text
) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.students s
     set tutor_nombre     = nullif(p_tutor_nombre, ''),
         tutor_parentesco = nullif(p_tutor_parentesco, ''),
         tutor_telefono   = nullif(p_tutor_telefono, '')
    from public.profiles p
   where p.id = s.profile_id
     and upper(p.code) = upper(p_code);
end $$;

revoke all on function public.update_student_tutor(text,text,text,text) from public;
grant execute on function public.update_student_tutor(text,text,text,text) to authenticated;
