-- =========================================================================
-- 0002_auth_link.sql
-- Vincula profiles con auth.users (Supabase Auth real) sin romper FKs.
-- Ejecuta en el SQL editor de Supabase DESPUÉS de schema.sql.
-- =========================================================================

-- 1) Nuevas columnas en profiles
alter table public.profiles
  add column if not exists auth_user_id uuid unique
    references auth.users(id) on delete cascade,
  add column if not exists activated_at timestamptz;

alter table public.profiles
  drop column if exists password_hash;

create index if not exists idx_profiles_auth on public.profiles(auth_user_id);

-- 2) Helpers RLS reescritos para resolver el profile vía auth_user_id
create or replace function public.current_profile_id()
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.profiles where auth_user_id = auth.uid() limit 1;
$$;

create or replace function public.current_role()
returns role_enum language sql stable security definer set search_path = public as $$
  select role from public.profiles where auth_user_id = auth.uid() limit 1;
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where auth_user_id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.current_teacher_id()
returns uuid language sql stable security definer set search_path = public as $$
  select t.id from public.teachers t
    join public.profiles p on p.id = t.profile_id
   where p.auth_user_id = auth.uid()
   limit 1;
$$;

create or replace function public.current_student_id()
returns uuid language sql stable security definer set search_path = public as $$
  select s.id from public.students s
    join public.profiles p on p.id = s.profile_id
   where p.auth_user_id = auth.uid()
   limit 1;
$$;

-- 3) Lectura básica de profiles para usuarios autenticados
drop policy if exists profiles_self_select on public.profiles;
drop policy if exists profiles_auth_read on public.profiles;
create policy profiles_auth_read on public.profiles for select
  using (auth.role() = 'authenticated');

-- 4) RPC pública para resolver código institucional → email durante el login.
create or replace function public.get_email_by_code(p_code text)
returns text
language sql stable security definer set search_path = public as $$
  select email from public.profiles
   where upper(code) = upper(p_code) and active = true
   limit 1;
$$;

revoke all on function public.get_email_by_code(text) from public;
grant execute on function public.get_email_by_code(text) to anon, authenticated;

-- 5) RPC para vincular profile pre-existente con la cuenta auth recién creada.
create or replace function public.link_profile_to_auth(p_code text, p_email text)
returns public.profiles
language plpgsql security definer set search_path = public as $$
declare
  v_profile public.profiles;
begin
  if auth.uid() is null then
    raise exception 'No authenticated session';
  end if;

  select * into v_profile
  from public.profiles
  where upper(code) = upper(p_code)
    and lower(email) = lower(p_email)
    and active = true
  limit 1;

  if v_profile.id is null then
    raise exception 'Profile not found for code/email';
  end if;

  if v_profile.auth_user_id is not null and v_profile.auth_user_id <> auth.uid() then
    raise exception 'Profile already linked to a different account';
  end if;

  update public.profiles
     set auth_user_id = auth.uid(),
         activated_at = coalesce(activated_at, now())
   where id = v_profile.id
   returning * into v_profile;

  return v_profile;
end $$;

revoke all on function public.link_profile_to_auth(text, text) from public;
grant execute on function public.link_profile_to_auth(text, text) to authenticated;

-- 6) RPC para previsualizar el correo enmascarado al pedir recuperación.
create or replace function public.get_masked_email_by_code(p_code text)
returns text
language sql stable security definer set search_path = public as $$
  select case
    when position('@' in email) > 2
      then substr(email, 1, 2) || repeat('•', 3) || substr(email, position('@' in email))
    else email
  end
  from public.profiles
  where upper(code) = upper(p_code) and active = true
  limit 1;
$$;

revoke all on function public.get_masked_email_by_code(text) from public;
grant execute on function public.get_masked_email_by_code(text) to anon, authenticated;
