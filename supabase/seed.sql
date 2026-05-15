-- =========================================================================
-- SCAA — Datos demo
-- Ejecuta DESPUÉS de schema.sql.
-- Las contraseñas son placeholders en texto plano para desarrollo.
-- En producción usa Supabase Auth o bcrypt en el backend.
-- =========================================================================

-- Limpieza opcional (descomenta si quieres re-sembrar)
-- truncate public.attendances, public.enrollments, public.schedules,
--          public.subjects, public.students, public.teachers,
--          public.groups, public.careers, public.profiles restart identity cascade;

-- Carreras
insert into public.careers (code, name, coordinator, department) values
  ('ISC', 'Ingeniería en Sistemas Computacionales', 'Dra. María López', 'Ingenierías'),
  ('LAE', 'Lic. en Administración de Empresas', 'Mtro. Juan Pérez', 'Ciencias Económicas')
on conflict (code) do nothing;

-- Grupos
insert into public.groups (name, career_id, semester, shift)
select 'A', c.id, 3, 'morning'::shift_enum from public.careers c where c.code = 'ISC'
on conflict do nothing;

insert into public.groups (name, career_id, semester, shift)
select 'B', c.id, 3, 'evening'::shift_enum from public.careers c where c.code = 'LAE'
on conflict do nothing;

-- Profiles: admin, profesor, alumno
insert into public.profiles (code, email, password_hash, role, first_name, last_name_paternal, last_name_maternal) values
  ('ADMIN', 'admin@uni.mx',     'admin123', 'admin',   'Admin',  'Sistema',  null),
  ('P201',  'profesor@uni.mx',  '123456',   'teacher', 'Carlos', 'Ramírez',  'García'),
  ('A1001', 'alumno@uni.mx',    '123456',   'student', 'Ana',    'Martínez', 'Hernández')
on conflict (code) do nothing;

-- Teacher
insert into public.teachers (profile_id, department)
select p.id, 'Ingenierías' from public.profiles p where p.code = 'P201'
on conflict do nothing;

-- Student
insert into public.students (profile_id, career_id, group_id, semester, shift)
select p.id, c.id, g.id, 3, 'morning'::shift_enum
from public.profiles p, public.careers c, public.groups g
where p.code = 'A1001' and c.code = 'ISC' and g.name = 'A' and g.career_id = c.id
on conflict do nothing;

-- Materias
insert into public.subjects (code, name, career_id, semester, teacher_id, group_id, classroom)
select 'MAT301', 'Estructuras de Datos', c.id, 3, t.id, g.id, 'A-201'
from public.careers c, public.teachers t, public.profiles tp, public.groups g
where c.code = 'ISC' and tp.code = 'P201' and t.profile_id = tp.id
  and g.name = 'A' and g.career_id = c.id
on conflict (code) do nothing;

insert into public.subjects (code, name, career_id, semester, teacher_id, group_id, classroom)
select 'MAT302', 'Bases de Datos', c.id, 3, t.id, g.id, 'A-202'
from public.careers c, public.teachers t, public.profiles tp, public.groups g
where c.code = 'ISC' and tp.code = 'P201' and t.profile_id = tp.id
  and g.name = 'A' and g.career_id = c.id
on conflict (code) do nothing;

-- Horarios
insert into public.schedules (subject_id, day_of_week, start_time, end_time, classroom)
select s.id, 'monday'::day_of_week_enum, '08:00', '10:00', s.classroom
from public.subjects s where s.code = 'MAT301'
on conflict do nothing;

insert into public.schedules (subject_id, day_of_week, start_time, end_time, classroom)
select s.id, 'wednesday'::day_of_week_enum, '10:00', '12:00', s.classroom
from public.subjects s where s.code = 'MAT302'
on conflict do nothing;

-- Inscripciones
insert into public.enrollments (student_id, subject_id)
select st.id, s.id
from public.students st, public.profiles sp, public.subjects s
where sp.code = 'A1001' and st.profile_id = sp.id
  and s.code in ('MAT301', 'MAT302')
on conflict do nothing;

-- Asistencias demo
insert into public.attendances (student_id, subject_id, attendance_date, check_in_time, status, registered_by)
select st.id, s.id, current_date - 1, now() - interval '1 day', 'present'::attendance_status_enum, t.id
from public.students st, public.profiles sp, public.subjects s, public.teachers t, public.profiles tp
where sp.code = 'A1001' and st.profile_id = sp.id
  and s.code = 'MAT301'
  and tp.code = 'P201' and t.profile_id = tp.id
on conflict do nothing;
