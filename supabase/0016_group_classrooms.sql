-- Aula base de cada grupo por periodo académico.
create table if not exists public.group_classrooms (
 id uuid primary key default gen_random_uuid(),
 group_id uuid not null references public.groups(id) on delete restrict,
 academic_period_id uuid not null references public.academic_periods(id) on delete restrict,
 classroom_id uuid not null references public.classrooms(id) on delete restrict,
 created_by uuid not null default auth.uid(),
 created_at timestamptz not null default now(),
 unique(group_id,academic_period_id)
);
alter table public.group_classrooms enable row level security;
drop policy if exists group_classrooms_read on public.group_classrooms;
create policy group_classrooms_read on public.group_classrooms for select to authenticated using(public.assignment_staff() or exists(select 1 from public.teaching_assignments a where a.group_id=group_classrooms.group_id and public.assignment_teacher_access(a.id)) or exists(select 1 from public.students s where s.group_id=group_classrooms.group_id and s.profile_id=public.current_profile_id()));
create or replace function public.set_group_classroom(p_group uuid,p_period uuid,p_classroom uuid) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not public.is_admin() then raise exception 'Sin permiso' using errcode='42501'; end if;
 if not exists(select 1 from public.groups where id=p_group) or not exists(select 1 from public.academic_periods where id=p_period) or not exists(select 1 from public.classrooms where id=p_classroom) then raise exception 'Grupo, periodo o aula no válido'; end if;
 insert into public.group_classrooms(group_id,academic_period_id,classroom_id,created_by)
 values(p_group,p_period,p_classroom,auth.uid())
 on conflict(group_id,academic_period_id) do update set classroom_id=excluded.classroom_id,created_by=auth.uid(),created_at=now();
end $$;
revoke all on function public.set_group_classroom(uuid,uuid,uuid) from public,anon;
grant execute on function public.set_group_classroom(uuid,uuid,uuid) to authenticated;

-- Enforce the group-period room server-side for ordinary BGUDG classes.
create or replace function public.assignment_group_room_guard() returns trigger
language plpgsql set search_path=public as $$
declare v_group uuid; v_period uuid; v_room public.classrooms;
begin
 if new.assignment_id is null then return new; end if;
 select group_id,academic_period_id into v_group,v_period
 from public.teaching_assignments where id=new.assignment_id;
 if v_group is null or v_period is null then raise exception 'La asignación requiere grupo y periodo'; end if;
 select c.* into v_room from public.group_classrooms gc
 join public.classrooms c on c.id=gc.classroom_id
 where gc.group_id=v_group and gc.academic_period_id=v_period;
 if v_room.id is null then raise exception 'Configura primero el aula del grupo para este periodo'; end if;
 new.classroom_id:=v_room.id;
 new.classroom:=v_room.code;
 return new;
end $$;
drop trigger if exists assignment_group_room_guard on public.schedules;
create trigger assignment_group_room_guard before insert or update of assignment_id,classroom_id,classroom
on public.schedules for each row execute function public.assignment_group_room_guard();
