-- Prevent changing the group's room after any official block exists in the period.
create or replace function public.set_group_classroom(p_group uuid,p_period uuid,p_classroom uuid) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not public.is_admin() then raise exception 'Sin permiso' using errcode='42501'; end if;
 if not exists(select 1 from public.groups where id=p_group) or not exists(select 1 from public.academic_periods where id=p_period) or not exists(select 1 from public.classrooms where id=p_classroom) then raise exception 'Grupo, periodo o aula no válido'; end if;
 if exists(
  select 1 from public.teaching_assignments a
  join public.assignment_revisions r on r.id=a.current_revision_id and r.status='confirmed'
  where a.group_id=p_group and a.academic_period_id=p_period
 ) then raise exception 'El grupo ya tiene horarios oficiales en este periodo. Para cambiar el aula se requiere una revisión administrativa del horario.'; end if;
 insert into public.group_classrooms(group_id,academic_period_id,classroom_id,created_by)
 values(p_group,p_period,p_classroom,auth.uid())
 on conflict(group_id,academic_period_id) do update set classroom_id=excluded.classroom_id,created_by=auth.uid(),created_at=now();
end $$;
