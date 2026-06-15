-- =========================================================================
-- SCAA — Sistema de Control de Asistencia Académica
-- Esquema completo para Supabase / PostgreSQL
-- Ejecuta este archivo en el SQL Editor del proyecto Supabase.
-- =========================================================================

-- Extensiones
create extension if not exists "pgcrypto";

-- =========================================================================
-- ENUMS
-- =========================================================================
do $$ begin
  create type role_enum as enum ('admin', 'teacher', 'student');
exception when duplicate_object then null; end $$;

do $$ begin
  create type attendance_status_enum as enum ('present', 'absent', 'justified');
exception when duplicate_object then null; end $$;

do $$ begin
  create type shift_enum as enum ('morning', 'evening');
exception when duplicate_object then null; end $$;

do $$ begin
  create type day_of_week_enum as enum ('monday','tuesday','wednesday','thursday','friday','saturday');
exception when duplicate_object then null; end $$;

-- =========================================================================
-- TRIGGER: updated_at
-- =========================================================================
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- =========================================================================
-- TABLA: profiles
-- Identidad institucional. Compatible a futuro con auth.users (id puede
-- coincidir con auth.users.id cuando migres a Supabase Auth).
-- =========================================================================
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  email text unique not null,
  password_hash text,
  role role_enum not null,
  first_name text not null,
  last_name_paternal text not null,
  last_name_maternal text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated on public.profiles;
create trigger trg_profiles_updated
before update on public.profiles
for each row execute function public.set_updated_at();

create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_profiles_active on public.profiles(active);

-- =========================================================================
-- TABLA: careers
-- =========================================================================
create table if not exists public.careers (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  coordinator text,
  department text,
  created_at timestamptz not null default now()
);

-- =========================================================================
-- TABLA: groups
-- =========================================================================
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  career_id uuid not null references public.careers(id) on delete cascade,
  semester integer not null check (semester between 1 and 12),
  shift shift_enum not null,
  created_at timestamptz not null default now(),
  unique (name, career_id, semester)
);

create index if not exists idx_groups_career on public.groups(career_id);

-- =========================================================================
-- TABLA: students
-- =========================================================================
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  career_id uuid not null references public.careers(id) on delete restrict,
  group_id uuid not null references public.groups(id) on delete restrict,
  semester integer not null check (semester between 1 and 12),
  shift shift_enum not null,
  status text not null default 'active',
  tutor_nombre text,
  tutor_parentesco text,
  tutor_telefono text,
  created_at timestamptz not null default now()
);

create index if not exists idx_students_career on public.students(career_id);
create index if not exists idx_students_group on public.students(group_id);

-- =========================================================================
-- TABLA: teachers
-- =========================================================================
create table if not exists public.teachers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  department text,
  status text not null default 'active',
  created_at timestamptz not null default now()
);

-- =========================================================================
-- TABLA: subjects
-- =========================================================================
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  career_id uuid not null references public.careers(id) on delete cascade,
  semester integer not null check (semester between 1 and 12),
  teacher_id uuid references public.teachers(id) on delete set null,
  group_id uuid references public.groups(id) on delete set null,
  classroom text,
  created_at timestamptz not null default now()
);

create index if not exists idx_subjects_teacher on public.subjects(teacher_id);
create index if not exists idx_subjects_career on public.subjects(career_id);
create index if not exists idx_subjects_group on public.subjects(group_id);

-- =========================================================================
-- TABLA: schedules
-- =========================================================================
create table if not exists public.schedules (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  day_of_week day_of_week_enum not null,
  start_time time not null,
  end_time time not null,
  classroom text,
  created_at timestamptz not null default now(),
  check (end_time > start_time)
);

create index if not exists idx_schedules_subject on public.schedules(subject_id);
create index if not exists idx_schedules_day on public.schedules(day_of_week);

-- =========================================================================
-- TABLA: enrollments
-- =========================================================================
create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (student_id, subject_id)
);

create index if not exists idx_enrollments_student on public.enrollments(student_id);
create index if not exists idx_enrollments_subject on public.enrollments(subject_id);

-- =========================================================================
-- TABLA: attendances
-- =========================================================================
create table if not exists public.attendances (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  attendance_date date not null,
  check_in_time timestamptz,
  status attendance_status_enum not null default 'present',
  registered_by uuid references public.teachers(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (student_id, subject_id, attendance_date)
);

create index if not exists idx_att_student on public.attendances(student_id);
create index if not exists idx_att_subject on public.attendances(subject_id);
create index if not exists idx_att_date on public.attendances(attendance_date);
create index if not exists idx_att_subject_date on public.attendances(subject_id, attendance_date);

-- =========================================================================
-- ROW LEVEL SECURITY
-- =========================================================================
-- NOTA: el login actual es personalizado (no usa Supabase Auth todavía).
-- Estas políticas asumen que cuando migres a Supabase Auth, profiles.id
-- coincidirá con auth.uid(). Mientras uses la anon key, el acceso será
-- el del rol "anon" — recomendado: trabajar contra la service_role key
-- desde un entorno controlado, o desactivar RLS temporalmente en dev.

-- Helper: rol del usuario actual (security definer evita recursión)
create or replace function public.current_role()
returns role_enum
language sql stable security definer set search_path = public as $$
  select p.role from public.profiles p where p.id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.current_teacher_id()
returns uuid language sql stable security definer set search_path = public as $$
  select t.id from public.teachers t where t.profile_id = auth.uid();
$$;

create or replace function public.current_student_id()
returns uuid language sql stable security definer set search_path = public as $$
  select s.id from public.students s where s.profile_id = auth.uid();
$$;

-- Habilitar RLS
alter table public.profiles    enable row level security;
alter table public.careers     enable row level security;
alter table public.groups      enable row level security;
alter table public.students    enable row level security;
alter table public.teachers    enable row level security;
alter table public.subjects    enable row level security;
alter table public.schedules   enable row level security;
alter table public.enrollments enable row level security;
alter table public.attendances enable row level security;

-- profiles: cada quien ve su perfil; admin ve todo
drop policy if exists profiles_self_select on public.profiles;
create policy profiles_self_select on public.profiles for select
  using (id = auth.uid() or public.is_admin());

drop policy if exists profiles_admin_all on public.profiles;
create policy profiles_admin_all on public.profiles for all
  using (public.is_admin()) with check (public.is_admin());

-- careers / groups: lectura pública para autenticados, escritura admin
drop policy if exists careers_read on public.careers;
create policy careers_read on public.careers for select using (auth.role() = 'authenticated');
drop policy if exists careers_admin on public.careers;
create policy careers_admin on public.careers for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists groups_read on public.groups;
create policy groups_read on public.groups for select using (auth.role() = 'authenticated');
drop policy if exists groups_admin on public.groups;
create policy groups_admin on public.groups for all using (public.is_admin()) with check (public.is_admin());

-- students
drop policy if exists students_self on public.students;
create policy students_self on public.students for select
  using (profile_id = auth.uid() or public.is_admin() or public.current_role() = 'teacher');
drop policy if exists students_admin on public.students;
create policy students_admin on public.students for all using (public.is_admin()) with check (public.is_admin());

-- teachers
drop policy if exists teachers_read on public.teachers;
create policy teachers_read on public.teachers for select using (auth.role() = 'authenticated');
drop policy if exists teachers_admin on public.teachers;
create policy teachers_admin on public.teachers for all using (public.is_admin()) with check (public.is_admin());

-- subjects: profesor ve las suyas, alumno las que cursa, admin todo
drop policy if exists subjects_read on public.subjects;
create policy subjects_read on public.subjects for select using (
  public.is_admin()
  or teacher_id = public.current_teacher_id()
  or exists (
    select 1 from public.enrollments e
    where e.subject_id = subjects.id and e.student_id = public.current_student_id()
  )
);
drop policy if exists subjects_admin on public.subjects;
create policy subjects_admin on public.subjects for all using (public.is_admin()) with check (public.is_admin());

-- schedules: lectura para autenticados, escritura admin
drop policy if exists schedules_read on public.schedules;
create policy schedules_read on public.schedules for select using (auth.role() = 'authenticated');
drop policy if exists schedules_admin on public.schedules;
create policy schedules_admin on public.schedules for all using (public.is_admin()) with check (public.is_admin());

-- enrollments
drop policy if exists enrollments_read on public.enrollments;
create policy enrollments_read on public.enrollments for select using (
  public.is_admin()
  or student_id = public.current_student_id()
  or exists (
    select 1 from public.subjects s
    where s.id = enrollments.subject_id and s.teacher_id = public.current_teacher_id()
  )
);
drop policy if exists enrollments_admin on public.enrollments;
create policy enrollments_admin on public.enrollments for all using (public.is_admin()) with check (public.is_admin());

-- attendances
drop policy if exists attendances_read on public.attendances;
create policy attendances_read on public.attendances for select using (
  public.is_admin()
  or student_id = public.current_student_id()
  or registered_by = public.current_teacher_id()
  or exists (
    select 1 from public.subjects s
    where s.id = attendances.subject_id and s.teacher_id = public.current_teacher_id()
  )
);
drop policy if exists attendances_teacher_write on public.attendances;
create policy attendances_teacher_write on public.attendances for insert with check (
  public.is_admin()
  or (
    registered_by = public.current_teacher_id()
    and exists (
      select 1 from public.subjects s
      where s.id = attendances.subject_id
        and s.teacher_id = public.current_teacher_id()
    )
  )
);
drop policy if exists attendances_teacher_update on public.attendances;
create policy attendances_teacher_update on public.attendances for update using (
  public.is_admin()
  or exists (
    select 1 from public.subjects s
    where s.id = attendances.subject_id
      and s.teacher_id = public.current_teacher_id()
  )
) with check (
  public.is_admin()
  or (
    registered_by = public.current_teacher_id()
    and exists (
      select 1 from public.subjects s
      where s.id = attendances.subject_id
        and s.teacher_id = public.current_teacher_id()
    )
  )
);
drop policy if exists attendances_admin_delete on public.attendances;
create policy attendances_admin_delete on public.attendances for delete using (public.is_admin());

-- =========================================================================
-- NOTA — Hardening posterior (ronda 1 de seguridad).
--
-- Tras aplicar este schema base, ejecutar en orden las migraciones:
--   0002_auth_link.sql
--   0003_auth_profile_link_by_email.sql
--   0004_import_helpers.sql
--   0005_fix_students_self_rls.sql
--   0006_fix_teacher_reads.sql
--   0007_fix_student_reads.sql
--   0008_control_escolar_role.sql
--   0009_add_student_tutor_contact_fields.sql
--   0010_harden_rpcs_and_pii.sql
--
-- Cambios relevantes introducidos por 0010 sobre lo declarado arriba:
--   - profiles: la policy `profiles_self_select` se reemplaza por
--     `profiles_self_staff_teacher_read` (self / staff / profesor de alumno
--     inscrito). Se revoca SELECT global de columnas y solo se concede sobre
--     columnas no sensibles; email y password_hash quedan accesibles únicamente
--     vía `my_profile_email()` / `staff_list_profile_emails()`.
--   - students: se eliminan las columnas tutor_nombre / tutor_parentesco /
--     tutor_telefono. Los datos del tutor viven en la tabla nueva
--     `student_contacts`, legible solo por admin, control_escolar y el propio
--     alumno (el rol teacher NO los ve).
--   - Vista `v_directory_public`: directorio sin PII para mapeos id→nombre.
--   - RPCs `upsert_student`, `upsert_teacher`, `upsert_subject`,
--     `update_student_tutor` validan internamente `is_admin()`.
-- =========================================================================
