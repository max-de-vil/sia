-- =========================================================================
-- 0003_auth_profile_link_by_email.sql
-- Endurece la vinculación Auth ↔ profiles usando SIEMPRE auth.users.id.
-- =========================================================================

create or replace function public.link_profile_to_auth(p_code text, p_email text)
returns public.profiles
language plpgsql security definer set search_path = public as $$
declare
  v_profile public.profiles;
  v_auth_email text;
begin
  if auth.uid() is null then
    raise exception 'No authenticated session';
  end if;

  v_auth_email := lower(coalesce(auth.jwt() ->> 'email', p_email));

  select * into v_profile
  from public.profiles
  where lower(email) = v_auth_email
    and (nullif(trim(p_code), '') is null or upper(code) = upper(trim(p_code)))
    and active = true
  limit 1;

  if v_profile.id is null then
    raise exception 'Profile not found for authenticated email';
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