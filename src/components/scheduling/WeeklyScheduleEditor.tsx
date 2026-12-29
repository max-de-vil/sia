import { useState } from "react";
import { db, useDbVersion } from "@/lib/dataStore";
import { Card } from "@/components/ui/card";
import { AssignmentEditor } from "./AssignmentEditor";
import { DAYS } from "@/types/scheduling";
import type { AssignmentContext, AssignmentEditorState } from "@/types/scheduling";
import { blockForCell, SHIFT_PERIODS, WEEKDAYS } from "@/utils/scheduleRules";

const keyOf = (day: string, start: string) => `${day}|${start}`;

/** Controlled grid: the parent owns teacher, shift, calendar and vigencia. */
export function WeeklyScheduleEditor({ context }: { context: AssignmentContext }) {
  useDbVersion();
  const data = db();
  const [editor, setEditor] = useState<AssignmentEditorState | null>(null);
  const cells = new Map<string, (typeof data.assignmentBlocks)[number]>();
  for (const assignment of data.assignments.filter(
    (a) => a.teacher_id === context.teacherId && a.academic_period_id === context.periodId && a.active,
  )) {
    const revision = data.revisions.find((r) => r.id === assignment.current_revision_id && r.status === "confirmed");
    if (!revision) continue;
    for (const block of data.assignmentBlocks.filter((b) => b.revision_id === revision.id)) {
      cells.set(keyOf(block.day_of_week, block.start_time.slice(0, 5)), block);
    }
  }
  function openCell(day: (typeof WEEKDAYS)[number], period: readonly [string, string]) {
    const existing = cells.get(keyOf(day, period[0]));
    if (existing) return;
    setEditor({
      context,
      draft: { expectedVersion: 0, subjectId: "", groupId: "", note: "", block: blockForCell(day, period) },
    });
  }
  return (
    <Card className="space-y-4 p-4">
      <h3 className="text-xl font-semibold">Horario semanal</h3>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-separate border-spacing-1 text-center text-sm">
          <thead><tr><th className="w-24 p-2 text-left">Horas</th>{WEEKDAYS.map((day) => <th key={day} className="p-2">{DAYS[day]}</th>)}</tr></thead>
          <tbody>{SHIFT_PERIODS[context.shift].map((period) => <tr key={period[0]}>
            <th className="whitespace-nowrap p-2 text-left">{period[0]}–{period[1]}</th>
            {WEEKDAYS.map((day) => {
              const item = cells.get(keyOf(day, period[0]));
              return <td key={day}><button type="button" onClick={() => openCell(day, period)} disabled={!!item} className="min-h-16 w-full rounded-xl border border-border bg-muted/30 p-2 text-left text-xs disabled:cursor-not-allowed disabled:opacity-70">{item ? "Clase asignada" : "+ Agregar clase"}</button></td>;
            })}
          </tr>)}</tbody>
        </table>
      </div>
      {editor && <AssignmentEditor initial={editor.draft} context={editor.context} onClose={() => setEditor(null)} />}
    </Card>
  );
}
