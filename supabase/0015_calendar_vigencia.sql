-- Shared calendar creation for the timetable editor.
-- Apply only after verifying the live Supabase migration history and schema.
begin;

create or replace function public.ensure_academic_period(p_start date, p_end date)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
  v_name text;
  v_id uuid;
  v_year integer;
  v_month integer;
  v_last_day date;
begin
  if not public.is_admin() then
    raise exception 'Sin permiso' using errcode = '42501';
  end if;

  if p_start is null or p_end is null or p_end < p_start then
    raise exception 'Captura fechas reales y válidas para el Calendario';
  end if;

  v_year := extract(year from p_start)::integer;
  v_month := extract(month from p_start)::integer;

  if v_month between 1 and 7 then
    v_code := v_year::text || '-A';
    v_name := v_code;
    v_last_day := make_date(v_year, 7, 31);
  else
    v_code := v_year::text || '-B';
    v_name := v_code;
    v_last_day := make_date(v_year, 12, 31);
  end if;

  if extract(year from p_end)::integer <> v_year or p_end > v_last_day then
    raise exception 'La vigencia debe permanecer dentro del Calendario %', v_code;
  end if;

  select id into v_id
  from public.academic_periods
  where code = v_code;

  if v_id is not null then
    if not exists (
      select 1 from public.academic_periods
      where id = v_id and starts_on = p_start and ends_on = p_end
    ) then
      raise exception 'El Calendario % ya existe con otras fechas de vigencia', v_code;
    end if;
    return v_id;
  end if;

  insert into public.academic_periods(code, name, starts_on, ends_on)
  values (v_code, v_name, p_start, p_end)
  on conflict (code) do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id from public.academic_periods where code = v_code;
    if not exists (
      select 1 from public.academic_periods
      where id = v_id and starts_on = p_start and ends_on = p_end
    ) then
      raise exception 'El Calendario % ya existe con otras fechas de vigencia', v_code;
    end if;
  end if;

  return v_id;
end;
$$;

revoke all on function public.ensure_academic_period(date, date) from public, anon;
grant execute on function public.ensure_academic_period(date, date) to authenticated;

commit;
