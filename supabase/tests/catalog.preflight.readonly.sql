-- REVIEW ONLY / SELECT ONLY. Run separately, only with authorization for live reads.
-- Works before 0014/0015; never invokes an import or migration.
begin transaction read only;
select version();
select * from supabase_migrations.schema_migrations order by version;
select id,code,name from public.careers order by code;
select column_name,data_type,is_nullable from information_schema.columns
 where table_schema='public' and table_name='subjects' order by ordinal_position;
select conname,pg_get_constraintdef(oid) from pg_constraint where conrelid='public.subjects'::regclass;
select indexname,indexdef from pg_indexes where schemaname='public' and tablename='subjects';
select career_id,semester,upper(trim(regexp_replace(name,'[[:space:]]+',' ','g'))) as normalized_name,
 count(*),array_agg(id),array_agg(code) from public.subjects where code is null
 group by 1,2,3 having count(*)>1;
select id,code,name,career_id,semester,teacher_id,group_id,classroom from public.subjects order by semester,name;
-- Preserve the full existing rows (including UUID/codes) as the reconciliation baseline.
select jsonb_agg(to_jsonb(s) order by s.id) as subjects_baseline from public.subjects s;
select 'schedules' as entity,count(*),md5(coalesce(string_agg(to_jsonb(t)::text,'|' order by id),'')) as fingerprint from public.schedules t
 union all select 'enrollments',count(*),md5(coalesce(string_agg(to_jsonb(t)::text,'|' order by id),'')) from public.enrollments t
 union all select 'attendances',count(*),md5(coalesce(string_agg(to_jsonb(t)::text,'|' order by id),'')) from public.attendances t;
select p.proname,pg_get_functiondef(p.oid),p.proacl from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname in ('save_catalog_subject','upsert_subject','is_admin','normalize_subject_name','import_bgudg_official_catalog');
-- Null/blank CRN and existing names with codes must be reconciled manually with the 53-name JSON.
select id,code,name,semester from public.subjects where code is null or trim(code)='';
commit;
