import { useState } from "react";
import { db, useDbVersion } from "@/lib/dataStore";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { AssignmentEditor } from "@/components/scheduling/AssignmentEditor";
import { AssignmentList } from "@/components/scheduling/AssignmentList";
import { TeacherTimetable } from "@/components/scheduling/TeacherTimetable";
import { WeeklyScheduleEditor } from "@/components/scheduling/WeeklyScheduleEditor";
import { CatalogSetup } from "@/components/scheduling/CatalogSetup";
import { Choice } from "@/components/scheduling/Choice";
import { useScheduleSync } from "@/hooks/useScheduleSync";
import { refreshAssignments } from "@/services/assignmentService";
import { idMaps } from "@/services/bootstrap";
import { STATUS_LABELS } from "@/types/scheduling";
import type { AssignmentDraft } from "@/types/scheduling";
export default function AssignmentsPage() {
  useDbVersion();
  useScheduleSync();
  const { user, bootstrapping } = useAuth();
  const data = db();
  const [editor, setEditor] = useState<AssignmentDraft | null | undefined>(undefined);
  const [filters, setFilters] = useState({
    period: "all",
    group: "all",
    teacher: "all",
    semester: "all",
    status: "all",
  });
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  async function refresh() {
    if (!user || refreshing) return;
    setRefreshing(true);
    setError("");
    try {
      await refreshAssignments(user.role, user.code);
      if (!db().schedulingReady) {
        setError("El esquema de asignaciones todavía no está instalado. No se modificó ningún horario.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo comprobar la conexión con el módulo de horarios.");
    } finally {
      setRefreshing(false);
    }
  }
  if (bootstrapping) return <p role="status">Cargando asignaciones…</p>;
  if (!data.schedulingReady)
    return (
      <Card className="p-6 space-y-3">
        <h2 className="text-xl font-semibold">Asignación de horarios</h2>
        <p role="status">
          La migración está pendiente de revisión y autorización. Tus horarios actuales no se han
          modificado.
        </p>
        <p className="text-sm text-muted-foreground">
          La administración de horarios se habilitará cuando el esquema 0014 esté instalado. No se escriben datos en el modelo anterior.
        </p>
        <Button onClick={() => void refresh()} disabled={refreshing}>
          Reintentar conexión
        </Button>
        {error && <p role="alert">{error}</p>}
        <ul className="text-sm">
          {data.schedules.map((s, i) => (
            <li key={i}>
              {s.materia_clave} · {s.dia} {s.hora_inicio}–{s.hora_fin} · {s.aula}
            </li>
          ))}
        </ul>
      </Card>
    );
  const items = data.assignments.filter(
    (a) =>
      (filters.period === "all" || a.academic_period_id === filters.period) &&
      (filters.group === "all" || a.group_id === filters.group) &&
      (filters.teacher === "all" || a.teacher_id === filters.teacher) &&
      (filters.status === "all" || a.status === filters.status) &&
      (filters.semester === "all" ||
        String(data.catalog.find((s) => s.id === a.subject_id)?.semester) === filters.semester),
  );
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Asignación de horarios</h2>
          <p className="text-sm text-muted-foreground">
            Secretaría administra, valida y publica los horarios oficiales. Profesores y alumnos solo consultan.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" disabled={refreshing} onClick={() => void refresh()}>
            Actualizar asignaciones
          </Button>
          <Button onClick={() => setEditor(null)}>Nueva asignación</Button>
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      <CatalogSetup />
      <WeeklyScheduleEditor />
      {editor !== undefined && (
        <AssignmentEditor initial={editor || undefined} onClose={() => setEditor(undefined)} />
      )}
      <Card className="p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {(["period", "semester", "group", "teacher", "status"] as const).map((key) => (
          <Choice
            key={key}
            label={
              {
                period: "Filtrar periodo",
                semester: "Filtrar semestre",
                group: "Filtrar grupo",
                teacher: "Filtrar profesor",
                status: "Filtrar estado",
              }[key]
            }
            value={filters[key]}
            onChange={(v) => setFilters({ ...filters, [key]: v })}
            options={[
              { value: "all", label: "Todos" },
              ...(key === "period"
                ? data.periods.map((p) => ({ value: p.id, label: p.name }))
                : key === "semester"
                  ? [...new Set(data.catalog.map((s) => s.semester))]
                      .sort((a, b) => a - b)
                      .map((s) => ({ value: String(s), label: `${s}°` }))
                  : key === "group"
                    ? data.rawGroups.map((g) => ({
                        value: g.id,
                        label: `${g.name} · ${g.semester}°`,
                      }))
                    : key === "teacher"
                      ? data.teachers
                          .map((t) => ({
                            value: idMaps.teacherIdByCode.get(t.codigo.toUpperCase()) || "",
                            label: `${t.nombre} ${t.apellido_paterno}`,
                          }))
                          .filter((t) => t.value)
                      : Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }))),
            ]}
          />
        ))}
      </Card>
      <AssignmentList items={items} onEdit={setEditor} />
      <TeacherTimetable />
    </div>
  );
}
