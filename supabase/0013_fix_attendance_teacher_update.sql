-- =========================================================================
-- 0013_fix_attendance_teacher_update.sql
--
-- BUG FIX (Profesor > Edición manual): al cambiar la asistencia pasada de
-- un alumno el icono cambiaba visualmente pero el cambio no persistía.
--
-- Causa raíz: las policies `attendances_teacher_write` /
-- `attendances_teacher_update` exigían `registered_by = current_teacher_id()`.
-- Si el registro original fue creado por otro profesor, por seed, o por
-- admin/control escolar, el UPDATE no afecta filas (sin error) y al recargar
-- desde Supabase vuelve el estado anterior.
--
-- Solución: el profesor TITULAR de la materia puede insertar y actualizar
-- cualquier asistencia de su materia, sin importar quién la registró
-- originalmente. Se sigue exigiendo que `registered_by` quede apuntando a
-- su propio teacher_id (idempotencia / auditoría) — esto se aplica en el
-- WITH CHECK del INSERT/UPDATE.
--
-- No cambia lecturas (attendances_read ya permitía leer al titular de la
-- materia), ni la policy de delete (sigue solo admin).
-- =========================================================================

drop policy if exists attendances_teacher_write on public.attendances;
create policy attendances_teacher_write on public.attendances
for insert
with check (
  public.is_admin()
  or (
    registered_by = public.current_teacher_id()
    and exists (
      select 1 from public.subjects s
      where s.id = attendances.subject_id
        and s.teacher_id = public.current_teacher_id()
    )
  )
);

drop policy if exists attendances_teacher_update on public.attendances;
create policy attendances_teacher_update on public.attendances
for update
using (
  public.is_admin()
  or exists (
    select 1 from public.subjects s
    where s.id = attendances.subject_id
      and s.teacher_id = public.current_teacher_id()
  )
)
with check (
  public.is_admin()
  or (
    registered_by = public.current_teacher_id()
    and exists (
      select 1 from public.subjects s
      where s.id = attendances.subject_id
        and s.teacher_id = public.current_teacher_id()
    )
  )
);
