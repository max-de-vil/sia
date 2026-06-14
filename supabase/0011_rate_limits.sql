-- =========================================================================
-- 0011_rate_limits.sql
-- Tabla y función de rate limiting basada en ventanas fijas.
-- Invocada únicamente desde Edge Functions con SERVICE ROLE.
-- =========================================================================

create table if not exists public.rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  count int not null default 0,
  primary key (bucket, window_start)
);

create index if not exists rate_limits_window_idx
  on public.rate_limits (window_start);

-- No grants a anon/authenticated. Solo service_role (acceso por defecto del SR).
revoke all on table public.rate_limits from anon, authenticated;
grant all on table public.rate_limits to service_role;

-- Función SECURITY DEFINER que registra y evalúa el límite.
-- Devuelve TRUE si la petición está permitida (incrementa el contador).
-- Devuelve FALSE si se excedió (no incrementa).
create or replace function public.check_rate_limit(
  p_bucket text,
  p_max int,
  p_window_seconds int
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_window_start timestamptz;
  v_count int;
begin
  -- Ventana fija alineada a múltiplos de p_window_seconds desde epoch.
  v_window_start := to_timestamp(
    floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds
  );

  insert into public.rate_limits (bucket, window_start, count)
  values (p_bucket, v_window_start, 1)
  on conflict (bucket, window_start) do update
    set count = public.rate_limits.count + 1
  returning count into v_count;

  return v_count <= p_max;
end;
$$;

revoke all on function public.check_rate_limit(text, int, int) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, int, int) to service_role;

-- Limpieza opcional (invocar manualmente o vía cron externo).
create or replace function public.cleanup_rate_limits()
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.rate_limits where window_start < now() - interval '1 day';
$$;

revoke all on function public.cleanup_rate_limits() from public, anon, authenticated;
grant execute on function public.cleanup_rate_limits() to service_role;
