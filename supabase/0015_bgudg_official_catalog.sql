-- REVIEW ONLY: NOT APPLIED. Requires reviewed 0014, not schema.sql rerun.
-- Source: owner's exact 53-name transcription; no curriculum PDF available in sandbox.
-- No generated CRN, careers, groups, teachers, periods, enrollments or schedules.
begin;
create or replace function public.bgudg_official_catalog() returns table(semester integer,name text)
language sql immutable parallel safe set search_path=public as $$
 values
 (1,'CONOCIMIENTO MATEMÁTICO I'),
 (1,'LENGUA Y COMUNICACIÓN'),
 (1,'INGLÉS NIVEL 1'),
 (1,'COMUNICACIÓN DIGITAL'),
 (1,'HISTORIA E IDENTIDAD UNIVERSITARIA'),
 (1,'SEXUALIDAD Y GÉNERO'),
 (1,'ESTILOS DE VIDA SALUDABLE'),
 (1,'TUTORÍA DE INGRESO I'),
 (2,'CONOCIMIENTO MATEMÁTICO II'),
 (2,'COMPRENSIÓN LECTORA I'),
 (2,'INGLÉS NIVEL 2'),
 (2,'CONSUMO Y PRODUCCIÓN DIGITAL'),
 (2,'QUÍMICA DE MI ENTORNO'),
 (2,'CONOCIMIENTO Y CIENCIA'),
 (2,'EDUCACIÓN SOCIOEMOCIONAL Y CULTURA DE LA PAZ'),
 (2,'DESARROLLO PERSONAL Y ACTIVIDAD FÍSICA'),
 (2,'TUTORÍA DE INGRESO II'),
 (3,'PENSAMIENTO MATEMÁTICO I'),
 (3,'COMPRENSIÓN LECTORA II'),
 (3,'INGLÉS NIVEL 3'),
 (3,'INNOVACIÓN TECNOLÓGICA Y PENSAMIENTO COMPUTACIONAL'),
 (3,'QUÍMICA DEL CARBONO'),
 (3,'EL MUNDO A TRAVÉS DEL ARTE'),
 (3,'DEPORTE Y RECREACIÓN'),
 (3,'TUTORÍA DE TRAYECTORIA I'),
 (3,'TRAYECTORIAS DE APRENDIZAJE ESPECIALIZANTES Y VINCULACIÓN (TAEV)'),
 (4,'PENSAMIENTO MATEMÁTICO II'),
 (4,'ANÁLISIS LITERARIO I'),
 (4,'INGLÉS NIVEL 4'),
 (4,'ESTUDIO DEL MOVIMIENTO'),
 (4,'FISIOLOGÍA CELULAR'),
 (4,'HISTORIA Y ARTE REGIONAL'),
 (4,'ANÁLISIS FILOSÓFICO'),
 (4,'TUTORÍA DE TRAYECTORIA II'),
 (4,'TRAYECTORIAS DE APRENDIZAJE ESPECIALIZANTES Y VINCULACIÓN (TAEV)'),
 (5,'ANÁLISIS MATEMÁTICO I'),
 (5,'ANÁLISIS LITERARIO II'),
 (5,'INGLÉS NIVEL 5'),
 (5,'FENÓMENOS TÉRMICOS Y ELECTROMAGNÉTICOS'),
 (5,'EVOLUCIÓN Y BIODIVERSIDAD'),
 (5,'HISTORIA SOCIOCULTURAL DE MÉXICO Y EL MUNDO'),
 (5,'PROBLEMAS ÉTICOS CONTEMPORÁNEOS'),
 (5,'TUTORÍA DE EGRESO I'),
 (5,'TRAYECTORIAS DE APRENDIZAJE ESPECIALIZANTES Y VINCULACIÓN (TAEV)'),
 (6,'ANÁLISIS MATEMÁTICO II'),
 (6,'RAZONAMIENTO VERBAL Y REDACCIÓN'),
 (6,'INGLÉS NIVEL 6'),
 (6,'GEOGRAFÍA HUMANA'),
 (6,'CIUDADANÍA GLOBAL'),
 (6,'EDUCACIÓN FINANCIERA'),
 (6,'IDENTIDAD Y PLAN DE VIDA'),
 (6,'TUTORÍA DE EGRESO II'),
 (6,'TRAYECTORIAS DE APRENDIZAJE ESPECIALIZANTES Y VINCULACIÓN (TAEV)')
$$;
revoke all on function public.bgudg_official_catalog() from public,anon;
grant execute on function public.bgudg_official_catalog() to authenticated,service_role;

-- Owner-only implementation; clients can only call the role-checked wrapper.
create or replace function public.import_bgudg_catalog_internal() returns integer
language plpgsql security definer set search_path=public as $$
declare career uuid; amount integer;
begin
 -- Serialize catalog writes during reconciliation; only subjects is write-locked.
 lock table public.subjects in share row exclusive mode;
 if (select count(*) from public.careers where code='BGUDG') <> 1
 then raise exception 'Se requiere exactamente una carrera BGUDG existente; no se creará'; end if;
 select id into career from public.careers where code='BGUDG' for share;
 if exists(select 1 from public.bgudg_official_catalog() c join public.subjects s
  on s.career_id=career and s.semester=c.semester and public.normalize_subject_name(s.name)=public.normalize_subject_name(c.name)
  where s.code is not null or s.name is distinct from c.name or s.teacher_id is not null or s.group_id is not null or s.classroom is not null)
 then raise exception 'Coincidencia ambigua con catálogo existente: revisar CRN/nombre/impartición sin sobrescribir'; end if;
 insert into public.subjects(code,name,career_id,semester)
  select null,c.name,career,c.semester from public.bgudg_official_catalog() c
  on conflict(career_id,semester,public.normalize_subject_name(name)) where code is null do nothing;
 get diagnostics amount=row_count;
 if (select count(*) from public.bgudg_official_catalog() c join public.subjects s
  on s.career_id=career and s.semester=c.semester and s.name=c.name and s.code is null) <> 53
 then raise exception 'La conciliación del catálogo no produjo exactamente 53 materias oficiales sin CRN'; end if;
 return amount;
end $$;
revoke all on function public.import_bgudg_catalog_internal() from public,anon,authenticated,service_role;

create or replace function public.import_bgudg_official_catalog() returns integer
language plpgsql security definer set search_path=public as $$
begin
 if not public.is_admin() then raise exception 'Sin permiso' using errcode='42501'; end if;
 return public.import_bgudg_catalog_internal();
end $$;
revoke all on function public.import_bgudg_official_catalog() from public,anon;
grant execute on function public.import_bgudg_official_catalog() to authenticated,service_role;

-- Executed only when the owner separately approves applying this whole migration.
-- This is the only data import: fixed dataset, no caller-supplied rows, no upsert_subject.
select public.import_bgudg_catalog_internal() as inserted_official_subjects;
commit;
