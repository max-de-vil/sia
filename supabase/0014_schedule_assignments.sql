-- REVIEW ONLY. Do not apply to ovausgmfnoalkwwhrevt until owner authorization.
-- Requires auditing live migrations (8 reported 20261112–20261116 != repo 0002–0013).
-- No careers, profiles, Auth or historical fields are modified.
begin;
create table if not exists public.academic_periods (
 id uuid primary key default gen_random_uuid(), code text not null unique,
 name text not null, starts_on date not null, ends_on date not null,
 created_at timestamptz not null default now(), check (ends_on >= starts_on),
 check (length(trim(code)) > 0 and length(trim(name)) > 0)
);
create table if not exists public.classrooms (
 id uuid primary key default gen_random_uuid(), code text not null,
 name text not null, created_at timestamptz not null default now(),
 check (length(trim(code)) > 0 and length(trim(name)) > 0)
);
create unique index if not exists classrooms_code_normalized on public.classrooms (upper(trim(code)));
create table if not exists public.teaching_assignments (
 id uuid primary key default gen_random_uuid(), subject_id uuid not null references public.subjects(id) on delete restrict,
 group_id uuid references public.groups(id) on delete restrict,
 teacher_id uuid references public.teachers(id) on delete restrict,
 academic_period_id uuid references public.academic_periods(id) on delete restrict,
 status text not null default 'draft' check (status in ('draft','pending_teacher','changes_requested','agreed','confirmed','cancelled')),
 active boolean not null default true, verification text not null default 'verified' check(verification in ('verified','legacy_unverified')),
 legacy_subject_id uuid unique references public.subjects(id) on delete restrict,
 current_revision_id uuid, created_by uuid, created_at timestamptz not null default now(),
 check (verification = 'legacy_unverified' or (group_id is not null and teacher_id is not null and academic_period_id is not null))
);
create unique index if not exists assignment_active_identity on public.teaching_assignments(subject_id,group_id,teacher_id,academic_period_id) where active and academic_period_id is not null;
create table if not exists public.assignment_revisions (
 id uuid primary key default gen_random_uuid(), assignment_id uuid not null references public.teaching_assignments(id) on delete restrict,
 version integer not null check(version > 0),
 status text not null default 'draft' check (status in ('draft','pending_teacher','changes_requested','agreed','confirmed','cancelled')),
 effective_from date, effective_to date, note text not null default '', response text,
 created_by uuid, sent_by uuid, sent_at timestamptz, responded_by uuid, responded_at timestamptz,
 confirmed_by uuid, confirmed_at timestamptz, cancelled_by uuid, cancelled_at timestamptz,
 created_at timestamptz not null default now(), unique(assignment_id,version), unique(id,assignment_id),
 check(effective_to is null or effective_from is null or effective_to >= effective_from)
);
create unique index if not exists assignment_one_proposal on public.assignment_revisions(assignment_id) where status in ('draft','pending_teacher','changes_requested','agreed');
create table if not exists public.assignment_events (
 id uuid primary key default gen_random_uuid(), assignment_id uuid not null references public.teaching_assignments(id) on delete restrict,
 revision_id uuid references public.assignment_revisions(id) on delete restrict, actor_id uuid,
 action text not null, details jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);
alter table public.schedules add column if not exists assignment_id uuid references public.teaching_assignments(id) on delete restrict;
alter table public.schedules add column if not exists revision_id uuid references public.assignment_revisions(id) on delete restrict;
alter table public.schedules add column if not exists classroom_id uuid references public.classrooms(id) on delete restrict;
alter table public.enrollments add column if not exists assignment_id uuid references public.teaching_assignments(id) on delete restrict;
alter table public.enrollments add column if not exists valid_from date;
alter table public.enrollments add column if not exists valid_to date;
alter table public.attendances add column if not exists assignment_id uuid references public.teaching_assignments(id) on delete restrict;
-- This catalog constraint replacement is required; no catalog rows are removed.
-- code is the optional CRN, never a generated identifier. Stable identity is subjects.id.
alter table public.subjects alter column code drop not null;
create or replace function public.normalize_subject_name(p_name text) returns text
language sql immutable strict parallel safe set search_path=public as $$
 select upper(trim(regexp_replace(p_name,'[[:space:]]+',' ','g')))
$$;
create unique index if not exists subjects_without_crn_identity
 on public.subjects(career_id,semester,public.normalize_subject_name(name)) where code is null;
create unique index if not exists subjects_catalog_identity on public.subjects(upper(trim(code)),semester,career_id);
alter table public.subjects drop constraint if exists subjects_code_key;
-- Replace only the documented uniqueness, keeping legacy-null write protection.
alter table public.enrollments drop constraint if exists enrollments_student_id_subject_id_key;
alter table public.attendances drop constraint if exists attendances_student_id_subject_id_attendance_date_key;
create unique index if not exists enrollments_assignment_unique on public.enrollments(student_id,assignment_id) where assignment_id is not null;
create unique index if not exists enrollments_legacy_unique on public.enrollments(student_id,subject_id) where assignment_id is null;
create unique index if not exists attendances_assignment_unique on public.attendances(student_id,assignment_id,attendance_date) where assignment_id is not null;
create unique index if not exists attendances_legacy_unique on public.attendances(student_id,subject_id,attendance_date) where assignment_id is null;
-- Constraint names/types MUST be compared with production before application.
do $$ begin
 if not exists(select 1 from pg_constraint where conname='assignment_current_revision_fk' and conrelid='public.teaching_assignments'::regclass) then
  alter table public.teaching_assignments add constraint assignment_current_revision_fk foreign key(current_revision_id,id) references public.assignment_revisions(id,assignment_id);
 end if;
 if not exists(select 1 from pg_constraint where conname='schedule_revision_assignment_fk' and conrelid='public.schedules'::regclass) then
  alter table public.schedules add constraint schedule_revision_assignment_fk foreign key(revision_id,assignment_id) references public.assignment_revisions(id,assignment_id);
 end if;
end $$;
create index if not exists assignments_subject_idx on public.teaching_assignments(subject_id);
create index if not exists assignments_group_idx on public.teaching_assignments(group_id);
create index if not exists assignments_teacher_idx on public.teaching_assignments(teacher_id);
create index if not exists assignments_period_idx on public.teaching_assignments(academic_period_id);
create index if not exists assignments_current_idx on public.teaching_assignments(current_revision_id);
create index if not exists revisions_assignment_idx on public.assignment_revisions(assignment_id);
create index if not exists events_assignment_idx on public.assignment_events(assignment_id,created_at);
create index if not exists events_revision_idx on public.assignment_events(revision_id);
create index if not exists schedules_assignment_idx on public.schedules(assignment_id);
create index if not exists schedules_revision_idx on public.schedules(revision_id);
create index if not exists schedules_classroom_idx on public.schedules(classroom_id);
create index if not exists enrollments_assignment_idx on public.enrollments(assignment_id);
create index if not exists attendances_assignment_date_idx on public.attendances(assignment_id,attendance_date);
create table if not exists public.assignment_migration_state (name text primary key, applied_at timestamptz not null default now());
grant all on public.assignment_migration_state to service_role;
revoke all on public.assignment_migration_state from anon,authenticated;
alter table public.assignment_migration_state enable row level security;
-- Idempotent legacy mapping. No fictitious periods/classrooms or new enrollment rows.
insert into public.teaching_assignments(subject_id,group_id,teacher_id,verification,legacy_subject_id,status)
 select id,group_id,teacher_id,'legacy_unverified',id,'confirmed' from public.subjects
 where not exists(select 1 from public.assignment_migration_state where name='0014_legacy_backfill')
 on conflict(legacy_subject_id) do nothing;
insert into public.assignment_revisions(assignment_id,version,status,note)
 select a.id,1,'confirmed','Horario legado existente; periodo y aula por verificar. No es una nueva publicación.'
 from public.teaching_assignments a where a.legacy_subject_id is not null
 on conflict(assignment_id,version) do nothing;
update public.teaching_assignments a set current_revision_id=r.id
 from public.assignment_revisions r where r.assignment_id=a.id and r.version=1
 and a.legacy_subject_id is not null and a.current_revision_id is null;
update public.schedules s set assignment_id=a.id,revision_id=a.current_revision_id
 from public.teaching_assignments a where a.legacy_subject_id=s.subject_id and s.assignment_id is null;
update public.enrollments e set assignment_id=a.id from public.teaching_assignments a
 where a.legacy_subject_id=e.subject_id and e.assignment_id is null;
update public.attendances e set assignment_id=a.id from public.teaching_assignments a
 where a.legacy_subject_id=e.subject_id and e.assignment_id is null;
insert into public.assignment_migration_state(name) values('0014_legacy_backfill') on conflict do nothing;
-- Never normalize subjects.classroom vs schedules.classroom, especially Fourier.

create or replace function public.assignment_staff() returns boolean language sql stable security definer set search_path=public as $$
 select public.is_admin() or public.is_control_escolar();
$$;
create or replace function public.assignment_student_access(p_assignment uuid) returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.teaching_assignments a join public.enrollments e on e.assignment_id=a.id
 join public.students s on s.id=e.student_id where a.id=p_assignment and s.id=public.current_student_id()
 and (a.verification='legacy_unverified' or (s.group_id=a.group_id and (e.valid_to is null or e.valid_to>=current_date))));
$$;
create or replace function public.assignment_read_access(p_assignment uuid) returns boolean language sql stable security definer set search_path=public as $$
 select public.assignment_staff() or exists(select 1 from public.teaching_assignments a where a.id=p_assignment and
 (a.teacher_id=public.current_teacher_id() or (a.current_revision_id is not null and public.assignment_student_access(a.id))));
$$;
create or replace function public.assignment_teacher_access(p_assignment uuid) returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.teaching_assignments where id=p_assignment and teacher_id=public.current_teacher_id());
$$;
create or replace function public.assignment_has_enrollment(p_assignment uuid,p_student uuid) returns boolean language sql stable security definer set search_path=public as $$
 select (public.assignment_staff() or p_student=public.current_student_id() or public.assignment_teacher_access(p_assignment)) and exists(select 1 from public.enrollments where assignment_id=p_assignment and student_id=p_student);
$$;
revoke all on function public.assignment_staff(),public.assignment_student_access(uuid),public.assignment_read_access(uuid),public.assignment_teacher_access(uuid),public.assignment_has_enrollment(uuid,uuid) from public,anon;
grant execute on function public.assignment_staff(),public.assignment_student_access(uuid),public.assignment_read_access(uuid),public.assignment_teacher_access(uuid),public.assignment_has_enrollment(uuid,uuid) to authenticated;
revoke all on public.academic_periods,public.classrooms,public.teaching_assignments,public.assignment_revisions,public.assignment_events from anon,authenticated;
grant select on public.academic_periods,public.classrooms,public.teaching_assignments,public.assignment_revisions,public.assignment_events to authenticated;
grant all on public.academic_periods,public.classrooms,public.teaching_assignments,public.assignment_revisions,public.assignment_events to service_role;
alter table public.academic_periods enable row level security;
alter table public.classrooms enable row level security;
alter table public.teaching_assignments enable row level security;
alter table public.assignment_revisions enable row level security;
alter table public.assignment_events enable row level security;
drop policy if exists periods_read on public.academic_periods;
create policy periods_read on public.academic_periods for select to authenticated using(true);
drop policy if exists classrooms_read on public.classrooms;
create policy classrooms_read on public.classrooms for select to authenticated using(true);
drop policy if exists assignments_read on public.teaching_assignments;
create policy assignments_read on public.teaching_assignments for select to authenticated using(
 public.assignment_staff() or (teacher_id=public.current_teacher_id() and (current_revision_id is not null or status<>'draft'))
 or (current_revision_id is not null and public.assignment_has_enrollment(id,public.current_student_id())));
drop policy if exists revisions_read on public.assignment_revisions;
create policy revisions_read on public.assignment_revisions for select to authenticated using(
 public.is_admin() or (public.assignment_teacher_access(assignment_id) and status<>'draft')
 or (status='confirmed' and (public.assignment_staff() or public.assignment_has_enrollment(assignment_id,public.current_student_id()))));
drop policy if exists events_read on public.assignment_events;
create policy events_read on public.assignment_events for select to authenticated using(public.is_admin() or public.assignment_teacher_access(assignment_id));
-- Hide new proposals even through old broad schedules_read. Keep legacy-null path.
drop policy if exists schedules_read on public.schedules;
create policy schedules_read on public.schedules for select to authenticated using(
 assignment_id is null or exists(select 1 from public.assignment_revisions r where r.id=revision_id
 and (public.is_admin() or (public.assignment_teacher_access(assignment_id) and r.status<>'draft')
 or (r.status='confirmed' and (public.assignment_staff() or public.assignment_student_access(assignment_id))))));
drop policy if exists enrollments_read on public.enrollments;
create policy enrollments_read on public.enrollments for select to authenticated using(
 public.assignment_staff() or student_id=public.current_student_id()
 or (assignment_id is not null and public.assignment_teacher_access(assignment_id))
 or (assignment_id is null and exists(select 1 from public.subjects s where s.id=subject_id and s.teacher_id=public.current_teacher_id())));
drop policy if exists enrollments_teacher_write on public.enrollments;
create policy enrollments_teacher_write on public.enrollments for insert to authenticated with check(
 assignment_id is null and exists(select 1 from public.subjects s where s.id=subject_id and s.teacher_id=public.current_teacher_id())
 and not exists(select 1 from public.teaching_assignments a where a.subject_id=subject_id));
drop policy if exists attendances_read on public.attendances;
create policy attendances_read on public.attendances for select to authenticated using(
 public.assignment_staff() or student_id=public.current_student_id()
 or (assignment_id is not null and public.assignment_teacher_access(assignment_id))
 or (assignment_id is null and exists(select 1 from public.subjects s where s.id=subject_id and s.teacher_id=public.current_teacher_id())));
drop policy if exists attendances_teacher_write on public.attendances;
create policy attendances_teacher_write on public.attendances for insert to authenticated with check(
 public.is_admin() or (registered_by=public.current_teacher_id() and
 ((assignment_id is not null and public.assignment_teacher_access(assignment_id) and public.assignment_has_enrollment(assignment_id,student_id))
 or (assignment_id is null and exists(select 1 from public.subjects s where s.id=subject_id and s.teacher_id=public.current_teacher_id())))));
drop policy if exists attendances_teacher_update on public.attendances;
create policy attendances_teacher_update on public.attendances for update to authenticated using(
 public.is_admin() or (assignment_id is not null and public.assignment_teacher_access(assignment_id))
 or (assignment_id is null and exists(select 1 from public.subjects s where s.id=subject_id and s.teacher_id=public.current_teacher_id())))
 with check(public.is_admin() or (registered_by=public.current_teacher_id() and
 ((assignment_id is not null and public.assignment_teacher_access(assignment_id) and public.assignment_has_enrollment(assignment_id,student_id))
 or (assignment_id is null and exists(select 1 from public.subjects s where s.id=subject_id and s.teacher_id=public.current_teacher_id())))));
drop policy if exists profiles_self_staff_teacher_read on public.profiles;
create policy profiles_self_staff_teacher_read on public.profiles for select to authenticated using(
 auth_user_id=auth.uid() or public.assignment_staff() or exists(
 select 1 from public.students s join public.enrollments e on e.student_id=s.id where s.profile_id=profiles.id
 and ((e.assignment_id is not null and public.assignment_teacher_access(e.assignment_id)) or
 (e.assignment_id is null and exists(select 1 from public.subjects sub where sub.id=e.subject_id and sub.teacher_id=public.current_teacher_id())))));
-- Consistency guard: forbid direct schedule edits / null-reference bypasses after cutover.
create or replace function public.assignment_reference_guard() returns trigger language plpgsql set search_path=public as $$
declare a public.teaching_assignments; r public.assignment_revisions;
begin
 if tg_op='DELETE' then
  if current_user in ('authenticated','anon') or exists(select 1 from public.assignment_revisions where id=old.revision_id and status='confirmed') then raise exception 'No se puede borrar un bloque oficial'; end if;
  return old;
 end if;
 if new.assignment_id is null then
  if exists(select 1 from public.teaching_assignments where subject_id=new.subject_id) then raise exception 'Se requiere una impartición concreta'; end if;
  return new;
 end if;
 select * into a from public.teaching_assignments where id=new.assignment_id;
 if a.subject_id is distinct from new.subject_id then raise exception 'Materia e impartición no coinciden'; end if;
 if tg_table_name='schedules' then
  if current_user in ('authenticated','anon') then raise exception 'Utiliza el editor de asignaciones'; end if;
  select * into r from public.assignment_revisions where id=new.revision_id and assignment_id=a.id;
  if r.id is null then raise exception 'Revisión no válida'; end if;
 elsif tg_table_name='attendances' then
  if tg_op='UPDATE' and (new.assignment_id is distinct from old.assignment_id or new.subject_id<>old.subject_id or new.student_id<>old.student_id or new.attendance_date<>old.attendance_date) then
   raise exception 'La identidad histórica no se puede cambiar';
  end if;
  if not public.assignment_has_enrollment(a.id,new.student_id) then raise exception 'Alumno no inscrito en la impartición'; end if;
  if tg_op='INSERT' and (a.current_revision_id is null or not a.active or (a.verification='verified' and not exists(select 1 from public.students where id=new.student_id and group_id=a.group_id))) then raise exception 'La impartición no está disponible para este alumno'; end if;
  if tg_op='INSERT' and a.verification='verified' and not exists(select 1 from public.assignment_revisions where assignment_id=a.id and status='confirmed' and new.attendance_date between effective_from and effective_to) then raise exception 'No existe horario oficial vigente para esa fecha'; end if;
 end if;
 return new;
end $$;
drop trigger if exists assignment_reference_guard on public.schedules;
create trigger assignment_reference_guard before insert or update or delete on public.schedules for each row execute function public.assignment_reference_guard();
drop trigger if exists assignment_reference_guard on public.enrollments;
create trigger assignment_reference_guard before insert or update on public.enrollments for each row execute function public.assignment_reference_guard();
drop trigger if exists assignment_reference_guard on public.attendances;
create trigger assignment_reference_guard before insert or update on public.attendances for each row execute function public.assignment_reference_guard();

create or replace function public.create_academic_period(p_code text,p_name text,p_start date,p_end date) returns uuid
language plpgsql security definer set search_path=public as $$
declare v uuid;
begin
 if not public.is_admin() then raise exception 'Sin permiso' using errcode='42501'; end if;
 insert into public.academic_periods(code,name,starts_on,ends_on) values(trim(p_code),trim(p_name),p_start,p_end) returning id into v;
 return v;
end $$;
create or replace function public.create_classroom(p_code text,p_name text) returns uuid
language plpgsql security definer set search_path=public as $$
declare v uuid;
begin
 if not public.is_admin() then raise exception 'Sin permiso' using errcode='42501'; end if;
 insert into public.classrooms(code,name) values(trim(p_code),trim(p_name)) returning id into v;
 return v;
end $$;
create or replace function public.save_catalog_subject(p_code text default null,p_name text default null,p_career uuid default null,p_semester integer default null) returns uuid
language plpgsql security definer set search_path=public as $$
declare v uuid; crn text:=nullif(trim(p_code),''); normalized text:=public.normalize_subject_name(p_name);
begin
 if not public.is_admin() then raise exception 'Sin permiso' using errcode='42501'; end if;
 if nullif(normalized,'') is null or p_career is null or p_semester is null or p_semester not between 1 and 12
 then raise exception 'Nombre, carrera y semestre válidos obligatorios'; end if;
 if crn is null then
  if exists(select 1 from public.subjects where career_id=p_career and semester=p_semester and public.normalize_subject_name(name)=normalized and code is not null)
  then raise exception 'Materia existente con CRN: revisar sin sobrescribir'; end if;
  insert into public.subjects(code,name,career_id,semester) values(null,normalized,p_career,p_semester)
   on conflict(career_id,semester,public.normalize_subject_name(name)) where code is null do nothing returning id into v;
  if v is null then select id into v from public.subjects where code is null and career_id=p_career and semester=p_semester and public.normalize_subject_name(name)=normalized; end if;
 else
  insert into public.subjects(code,name,career_id,semester) values(crn,trim(p_name),p_career,p_semester)
   on conflict(upper(trim(code)),semester,career_id) do update set name=excluded.name returning id into v;
 end if;
 return v;
end $$;
-- This is the only path for saving proposal blocks. Identity is immutable after creation.
create or replace function public.save_assignment_draft(p_assignment uuid,p_revision uuid,p_expected integer,p_subject uuid,p_group uuid,p_teacher uuid,p_period uuid,p_effective date,p_note text,p_blocks jsonb)
returns uuid language plpgsql security definer set search_path=public as $$
declare a public.teaching_assignments; r public.assignment_revisions; per public.academic_periods; b jsonb; next_version integer;
begin
 if not public.is_admin() then raise exception 'Sin permiso' using errcode='42501'; end if;
 select * into per from public.academic_periods where id=p_period;
 if per.id is null or p_effective is null or p_effective<per.starts_on or p_effective>per.ends_on then raise exception 'Periodo o vigencia no válida'; end if;
 if not exists(select 1 from public.subjects s join public.groups g on g.career_id=s.career_id and g.semester=s.semester where s.id=p_subject and g.id=p_group) then raise exception 'Materia y grupo incompatibles'; end if;
 if not exists(select 1 from public.teachers t join public.profiles p on p.id=t.profile_id where t.id=p_teacher and p.active and t.status in ('active','activo')) then raise exception 'Profesor no activo'; end if;
 if p_assignment is null then
  insert into public.teaching_assignments(subject_id,group_id,teacher_id,academic_period_id,created_by) values(p_subject,p_group,p_teacher,p_period,auth.uid()) returning * into a;
 else
  select * into a from public.teaching_assignments where id=p_assignment for update;
  if a.id is null or not a.active then raise exception 'Asignación no disponible'; end if;
  if a.subject_id<>p_subject or a.group_id is distinct from p_group or a.teacher_id is distinct from p_teacher or (a.academic_period_id is not null and a.academic_period_id<>p_period) then raise exception 'No se puede cambiar la identidad de la impartición'; end if;
  if a.academic_period_id is null then update public.teaching_assignments set academic_period_id=p_period where id=a.id; end if;
 end if;
 if p_revision is null then
  select coalesce(max(version),0)+1 into next_version from public.assignment_revisions where assignment_id=a.id;
  if p_expected is distinct from next_version-1 then raise exception 'Versión obsoleta'; end if;
  insert into public.assignment_revisions(assignment_id,version,effective_from,effective_to,note,created_by) values(a.id,next_version,p_effective,per.ends_on,coalesce(p_note,''),auth.uid()) returning * into r;
 else
  select * into r from public.assignment_revisions where id=p_revision and assignment_id=a.id for update;
  if r.id is null or r.version<>p_expected or r.status not in ('draft','changes_requested') then raise exception 'Versión obsoleta o no editable'; end if;
  update public.assignment_revisions set version=version+1,status='draft',effective_from=p_effective,effective_to=per.ends_on,note=coalesce(p_note,''),response=null,responded_by=null,responded_at=null where id=r.id returning * into r;
  -- Delete only unpublished proposal blocks; never a confirmed/historical row.
  delete from public.schedules where revision_id=r.id;
 end if;
 if jsonb_typeof(p_blocks)<>'array' or jsonb_array_length(p_blocks)=0 then raise exception 'Agrega al menos un bloque'; end if;
 for b in select * from jsonb_array_elements(p_blocks) loop
  if (b->>'start_time')::time >= (b->>'end_time')::time or not exists(select 1 from public.classrooms where id=(b->>'classroom_id')::uuid) then raise exception 'Horario o aula no válida'; end if;
  insert into public.schedules(subject_id,assignment_id,revision_id,day_of_week,start_time,end_time,classroom_id,classroom)
  select a.subject_id,a.id,r.id,(b->>'day_of_week')::public.day_of_week_enum,(b->>'start_time')::time,(b->>'end_time')::time,c.id,c.code from public.classrooms c where c.id=(b->>'classroom_id')::uuid;
 end loop;
 if exists(select 1 from public.schedules x join public.schedules y on x.revision_id=y.revision_id and x.id<y.id and x.day_of_week=y.day_of_week and x.start_time<y.end_time and y.start_time<x.end_time where x.revision_id=r.id) then raise exception 'Los bloques se solapan entre sí'; end if;
 update public.teaching_assignments set status='draft' where id=a.id;
 insert into public.assignment_events(assignment_id,revision_id,actor_id,action) values(a.id,r.id,auth.uid(),'draft_saved');
 return r.id;
end $$;
create or replace function public.schedule_day_number(p_day public.day_of_week_enum) returns integer language sql immutable as $$
 select case p_day when 'monday' then 1 when 'tuesday' then 2 when 'wednesday' then 3 when 'thursday' then 4 when 'friday' then 5 when 'saturday' then 6 end;
$$;
create or replace function public.assignment_sync_enrollments(p_assignment uuid) returns void language plpgsql security definer set search_path=public as $$
declare a public.teaching_assignments; r public.assignment_revisions;
begin
 select * into a from public.teaching_assignments where id=p_assignment;
 select * into r from public.assignment_revisions where id=a.current_revision_id;
 if a.verification<>'verified' or not a.active or r.status<>'confirmed' or r.effective_to<current_date then return; end if;
 insert into public.enrollments(student_id,subject_id,assignment_id,valid_from,valid_to)
 select s.id,a.subject_id,a.id,r.effective_from,r.effective_to from public.students s
 where s.group_id=a.group_id and s.status in ('active','activo')
 on conflict(student_id,assignment_id) where assignment_id is not null do nothing;
end $$;
revoke all on function public.assignment_sync_enrollments(uuid) from public,anon,authenticated;
create or replace function public.assignment_transition(p_revision uuid,p_expected integer,p_action text,p_response text default '') returns void
language plpgsql security definer set search_path=public as $$
declare r public.assignment_revisions; a public.teaching_assignments; prev public.assignment_revisions; resource text; conflict_id uuid;
begin
 -- Lock parent before revision, consistently with save_assignment_draft.
 select * into a from public.teaching_assignments where id=(select assignment_id from public.assignment_revisions where id=p_revision) for update;
 select * into r from public.assignment_revisions where id=p_revision for update;
 if r.id is null or r.version<>p_expected then raise exception 'Versión obsoleta'; end if;
 if p_action in ('send','confirm','cancel') then
  if not public.is_admin() then raise exception 'Sin permiso' using errcode='42501'; end if;
 elsif p_action in ('accept','request_changes') then
  if a.teacher_id is distinct from public.current_teacher_id() then raise exception 'Sin permiso' using errcode='42501'; end if;
 else raise exception 'Acción desconocida'; end if;
 if p_action='send' and r.status='draft' then
  update public.assignment_revisions set status='pending_teacher',sent_by=auth.uid(),sent_at=now() where id=r.id;
 elsif p_action in ('accept','request_changes') and r.status='pending_teacher' then
  if p_action='request_changes' and nullif(trim(p_response),'') is null then raise exception 'Describe los cambios solicitados'; end if;
  update public.assignment_revisions set status=case when p_action='accept' then 'agreed' else 'changes_requested' end,
  responded_by=auth.uid(),responded_at=now(),response=p_response where id=r.id;
 elsif p_action='confirm' and r.status='agreed' then
  if a.academic_period_id is null or a.group_id is null or a.teacher_id is null or r.effective_from is null or r.effective_from<current_date then raise exception 'Revisa periodo y vigencia; no se publica retroactivamente'; end if;
  if not exists(select 1 from public.subjects s join public.groups g on g.career_id=s.career_id and g.semester=s.semester where s.id=a.subject_id and g.id=a.group_id) or not exists(select 1 from public.teachers t join public.profiles p on p.id=t.profile_id where t.id=a.teacher_id and p.active and t.status in ('active','activo')) or not exists(select 1 from public.academic_periods p where p.id=a.academic_period_id and r.effective_from>=p.starts_on and r.effective_to<=p.ends_on) then raise exception 'La asignación requiere revisión de grupo, profesor o periodo'; end if;
  if not exists(select 1 from public.schedules where revision_id=r.id) or exists(select 1 from public.schedules where revision_id=r.id and (classroom_id is null or end_time<=start_time)) then raise exception 'Bloques incompletos'; end if;
  for resource in select distinct k from (
   select 'teacher:'||a.teacher_id as k union all select 'group:'||a.group_id
   union all select 'room:'||classroom_id from public.schedules where revision_id=r.id) q order by k loop
   perform pg_advisory_xact_lock(hashtextextended(resource,0));
  end loop;
  select y.id into conflict_id from public.schedules x join public.schedules y on x.day_of_week=y.day_of_week
   and x.start_time<y.end_time and y.start_time<x.end_time
   join public.assignment_revisions yr on yr.id=y.revision_id and yr.status='confirmed'
   join public.teaching_assignments ya on ya.id=y.assignment_id
   where x.revision_id=r.id and y.assignment_id<>a.id and
    (ya.teacher_id=a.teacher_id or ya.group_id=a.group_id or y.classroom_id=x.classroom_id
     or (y.classroom_id is null and upper(trim(y.classroom))=(select upper(trim(code)) from public.classrooms where id=x.classroom_id)))
   and greatest(r.effective_from,coalesce(yr.effective_from,r.effective_from)) <= least(r.effective_to,coalesce(yr.effective_to,r.effective_to))
   and greatest(r.effective_from,coalesce(yr.effective_from,r.effective_from)) +
    ((public.schedule_day_number(x.day_of_week)-extract(isodow from greatest(r.effective_from,coalesce(yr.effective_from,r.effective_from)))::integer+7)%7)
    <= least(r.effective_to,coalesce(yr.effective_to,r.effective_to)) limit 1;
  if conflict_id is not null then raise exception 'Solapamiento de profesor, grupo o aula con bloque %',conflict_id using errcode='23P01'; end if;
  select * into prev from public.assignment_revisions where id=a.current_revision_id;
  if prev.id is not null then
   if prev.effective_from is not null and r.effective_from<=prev.effective_from then raise exception 'La nueva vigencia debe ser posterior a la oficial'; end if;
   update public.assignment_revisions set effective_to=r.effective_from-1 where id=prev.id;
  end if;
  update public.assignment_revisions set status='confirmed',confirmed_by=auth.uid(),confirmed_at=now() where id=r.id;
  update public.teaching_assignments set current_revision_id=r.id,verification='verified',status='confirmed' where id=a.id;
  perform public.assignment_sync_enrollments(a.id);
 elsif p_action='cancel' and r.status<>'cancelled' then
  update public.assignment_revisions set status='cancelled',cancelled_by=auth.uid(),cancelled_at=now() where id=r.id;
  if a.current_revision_id=r.id then update public.teaching_assignments set active=false,status='cancelled' where id=a.id; end if;
 elsif (p_action='send' and r.status='pending_teacher') or (p_action='accept' and r.status='agreed') or (p_action='confirm' and r.status='confirmed') or (p_action='cancel' and r.status='cancelled') then
  return; -- Same retry, no duplicate enrollments/audit records.
 else raise exception 'Transición no permitida desde %',r.status; end if;
 update public.teaching_assignments set status=(select status from public.assignment_revisions where id=r.id) where id=a.id;
 insert into public.assignment_events(assignment_id,revision_id,actor_id,action,details) values(a.id,r.id,auth.uid(),p_action,jsonb_build_object('response',p_response));
end $$;
-- New active students inherit official group assignments; history is never moved/deleted.
create or replace function public.assignment_student_changed() returns trigger language plpgsql security definer set search_path=public as $$
declare a uuid;
begin
 if tg_op='UPDATE' and new.group_id is not distinct from old.group_id and new.status is not distinct from old.status then return new; end if;
 for a in select id from public.teaching_assignments where group_id=new.group_id and verification='verified' and active and current_revision_id is not null loop
  perform public.assignment_sync_enrollments(a);
 end loop;
 return new;
end $$;
drop trigger if exists assignment_student_changed on public.students;
create trigger assignment_student_changed after insert or update of group_id,status on public.students for each row execute function public.assignment_student_changed();
revoke all on function public.create_academic_period(text,text,date,date),public.create_classroom(text,text),public.save_catalog_subject(text,text,uuid,integer),public.save_assignment_draft(uuid,uuid,integer,uuid,uuid,uuid,uuid,date,text,jsonb),public.assignment_transition(uuid,integer,text,text) from public,anon;
grant execute on function public.create_academic_period(text,text,date,date),public.create_classroom(text,text),public.save_catalog_subject(text,text,uuid,integer),public.save_assignment_draft(uuid,uuid,integer,uuid,uuid,uuid,uuid,date,text,jsonb),public.assignment_transition(uuid,integer,text,text) to authenticated;
-- No Realtime changes are necessary: frontend scoped polling + focus refetch.
commit;
