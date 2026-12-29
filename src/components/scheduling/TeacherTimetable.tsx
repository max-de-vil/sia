import { useEffect, useMemo, useState } from "react";
import { db } from "@/lib/dataStore";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { idMaps } from "@/services/bootstrap";
import { DAYS } from "@/types/scheduling";
import { buildTimetablePdf, downloadPdf, printTimetable } from "@/services/schedulePdfService";
import type { TimetableDocument } from "@/services/schedulePdfService";
import { Choice } from "./Choice";
export function TeacherTimetable() {
  const data = db();
  const [teacher, setTeacher] = useState("");
  const [period, setPeriod] = useState("all");
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const doc = useMemo<TimetableDocument>(() => {
    const t = data.teachers.find(
      (t) => idMaps.teacherIdByCode.get(t.codigo.toUpperCase()) === teacher,
    );
    const assignments = data.assignments.filter(
      (a) => a.active && a.current_revision_id &&
        a.teacher_id === teacher &&
        (period === "all" || a.academic_period_id === period),
    );
    const rows = assignments.flatMap((a) => {
      const official = data.revisions.filter(
        (r) => r.id === a.current_revision_id && r.assignment_id === a.id && r.status === "confirmed",
      );
      const s = data.catalog.find((s) => s.id === a.subject_id);
      return official.flatMap((r) =>
        data.assignmentBlocks
          .filter((b) => b.revision_id === r.id)
          .map((b) => ({
            subject: s?.name || "",
            code: s?.code || "Sin CRN",
            group: data.rawGroups.find((g) => g.id === a.group_id)?.name || "Por verificar",
            semester: s?.semester || 0,
            day: DAYS[b.day_of_week],
            start: b.start_time.slice(0, 5),
            end: b.end_time.slice(0, 5),
            room: b.classroom || "Por verificar",
            period: `${data.periods.find((p) => p.id === a.academic_period_id)?.name || "Periodo por verificar (legado)"}${r.effective_from || r.effective_to ? ` (${r.effective_from || "Inicio por verificar"} a ${r.effective_to || "Fin por verificar"})` : ""}`,
          })),
      );
    });
    return {
      teacher: t ? `${t.nombre} ${t.apellido_paterno} ${t.apellido_materno}` : "",
      teacherCode: t?.codigo || "",
      rows,
    };
  }, [data, teacher, period]);
  useEffect(() => setBytes(null), [doc]);
  async function prepare() {
    setBusy(true);
    setError("");
    try {
      setBytes(await buildTimetablePdf(doc));
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo generar el PDF.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card className="p-5 space-y-4">
      <h3 className="font-semibold text-lg">Horario completo del profesor</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <Choice
          label="Consultar profesor"
          value={teacher}
          onChange={(v) => {
            setTeacher(v);
            setBytes(null);
          }}
          options={data.teachers
            .map((t) => ({
              value: idMaps.teacherIdByCode.get(t.codigo.toUpperCase()) || "",
              label: `${t.nombre} ${t.apellido_paterno} · ${t.codigo}`,
            }))
            .filter((t) => !!t.value)}
        />
        <Choice
          label="Periodo del horario"
          value={period}
          onChange={(v) => {
            setPeriod(v);
            setBytes(null);
          }}
          options={[
            { value: "all", label: "Todos los periodos" },
            ...data.periods.map((p) => ({ value: p.id, label: p.name })),
          ]}
        />
      </div>
      {teacher && (
        <>
          <p className="text-sm">{doc.rows.length} bloques oficiales. No se incluyen propuestas.</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  {["Materia", "Grupo", "Semestre", "Día", "Horario", "Aula", "Periodo"].map(
                    (h) => (
                      <th className="text-left p-2" key={h}>
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {doc.rows.map((r, i) => (
                  <tr className="border-t border-border" key={i}>
                    <td className="p-2">
                      {r.subject} · {r.code}
                    </td>
                    <td>{r.group}</td>
                    <td>{r.semester}</td>
                    <td>{r.day}</td>
                    <td>
                      {r.start}–{r.end}
                    </td>
                    <td>{r.room}</td>
                    <td>{r.period}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button disabled={busy || !doc.rows.length} onClick={() => void prepare()}>
              {busy ? "Preparando PDF…" : "Preparar PDF"}
            </Button>
            {bytes && (
              <Button onClick={() => downloadPdf(bytes, `horario-${doc.teacherCode}.pdf`)}>
                Descargar PDF
              </Button>
            )}
            <Button
              variant="outline"
              disabled={!doc.rows.length}
              onClick={() => {
                try {
                  printTimetable(doc);
                } catch (e) {
                  setError(e instanceof Error ? e.message : "No se pudo imprimir.");
                }
              }}
            >
              Imprimir horario
            </Button>
          </div>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </Card>
  );
}
