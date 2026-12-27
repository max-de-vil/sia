-- SELECT ONLY. Inspect in the owner's existing Supabase SQL Editor; do not apply 0014 yet.
select version();
select * from supabase_migrations.schema_migrations order by version;
select table_name,column_name,data_type,is_nullable from information_schema.columns
 where table_schema='public' and table_name in ('subjects','schedules','enrollments','attendances','profiles','students','groups','teachers') order by table_name,ordinal_position;
select c.relname,c.relrowsecurity,c.relforcerowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r';
select * from pg_policies where schemaname='public' order by tablename,policyname;
select t.relname,con.conname,pg_get_constraintdef(con.oid) from pg_constraint con join pg_class t on t.oid=con.conrelid join pg_namespace n on n.oid=t.relnamespace where n.nspname='public' order by t.relname,con.conname;
select * from information_schema.table_privileges where table_schema='public' and grantee in ('anon','authenticated','service_role');
select * from information_schema.column_privileges where table_schema='public' and table_name='profiles';
select p.proname,pg_get_function_identity_arguments(p.oid),p.prosecdef,p.proconfig,p.proacl,pg_get_functiondef(p.oid) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('is_admin','is_control_escolar','is_staff_read','current_role','current_profile_id','current_teacher_id','current_student_id','current_student_subject_ids','upsert_subject');
select * from pg_publication_tables;
select 'careers' as entity,count(*) from public.careers union all select 'groups',count(*) from public.groups union all select 'subjects',count(*) from public.subjects union all select 'schedules',count(*) from public.schedules union all select 'students',count(*) from public.students union all select 'teachers',count(*) from public.teachers union all select 'enrollments',count(*) from public.enrollments union all select 'attendances',count(*) from public.attendances;
select id,code,name from public.careers;
select upper(trim(code)),semester,career_id,count(*) from public.subjects group by 1,2,3 having count(*)>1;
select s.id,s.code,s.teacher_id,s.group_id,s.classroom as catalog_classroom,h.id as schedule_id,h.classroom as block_classroom,h.day_of_week,h.start_time,h.end_time from public.subjects s left join public.schedules h on h.subject_id=s.id order by s.code;
select e.id,e.subject_id,e.student_id from public.enrollments e join public.students st on st.id=e.student_id join public.subjects s on s.id=e.subject_id where st.group_id is distinct from s.group_id;
select count(*) as attendances_without_enrollment from public.attendances a where not exists(select 1 from public.enrollments e where e.subject_id=a.subject_id and e.student_id=a.student_id);
select min(attendance_date),max(attendance_date),status,count(*) from public.attendances group by status;
