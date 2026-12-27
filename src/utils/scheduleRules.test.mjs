import { describe, test, expect } from "bun:test";
import {
  overlaps,
  validateBlocks,
  permittedActions,
  revisionApplies,
  referenceFor,
} from "./scheduleRules.ts";
import { buildTimetablePdf } from "../services/schedulePdfService.ts";
const block = {
  day_of_week: "monday",
  start_time: "08:00",
  end_time: "09:00",
  classroom_id: "room",
};
describe("horarios", () => {
  test("fin posterior obligatorio", () => {
    expect(validateBlocks([{ ...block, end_time: "08:00" }])).not.toBeNull();
  });
  test("bloques contiguos válidos", () => {
    expect(overlaps(block, { ...block, start_time: "09:00", end_time: "10:00" })).toBe(false);
  });
  test("cruce interno rechazado", () => {
    expect(validateBlocks([block, { ...block, start_time: "08:30" }])).not.toBeNull();
  });
  test("aula obligatoria", () => {
    expect(validateBlocks([{ ...block, classroom_id: "" }])).not.toBeNull();
  });
  test("aceptar no publica", () => {
    expect(permittedActions("pending_teacher", "profesor")).toEqual(["accept", "request_changes"]);
    expect(permittedActions("pending_teacher", "admin")).not.toContain("confirm");
  });
  test("admin publica solo acuerdo", () => {
    expect(permittedActions("agreed", "admin")).toContain("confirm");
  });
  test("dos imparticiones de un código tienen referencias distintas", () => {
    expect(referenceFor("sub", "a1", "MAT")).not.toEqual(referenceFor("sub", "a2", "MAT"));
  });
  test("vigencias evitan mezclar revisiones", () => {
    expect(revisionApplies("2026-01-01", "2026-06-30", "2026-07-01")).toBe(false);
    expect(revisionApplies("2026-07-01", null, "2026-07-01")).toBe(true);
  });
  test("PDF real multipágina con materias y periodo", async () => {
    const row = {
      subject: "Análisis de Fourier",
      code: "MAT",
      group: "B",
      semester: 6,
      day: "Lunes",
      start: "08:00",
      end: "10:00",
      room: "A-1",
      period: "2027 A",
    };
    const bytes = await buildTimetablePdf({
      teacher: "Docente de prueba",
      teacherCode: "T",
      rows: Array(55).fill(row),
    });
    expect(new TextDecoder().decode(bytes.slice(0, 4))).toBe("%PDF");
    const { PDFDocument } = await import("pdf-lib");
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBeGreaterThanOrEqual(4);
    expect(bytes.length).toBeGreaterThan(2000);
  });
});
