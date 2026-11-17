import { describe, expect, test } from "bun:test";
import { filterSubjectHistory } from "./alumno.historialFilter.ts";

const records = [
  {
    id: "1",
    alumno_codigo: "AL-1",
    materia_clave: "MAT-01",
    fecha: "2026-11-16",
    estado: "asistencia",
    registrado_por: "PROF-1",
  },
  {
    id: "2",
    alumno_codigo: "AL-1",
    materia_clave: "MAT-02",
    fecha: "2026-11-16",
    estado: "falta",
    registrado_por: "PROF-2",
  },
];

describe("student subject history", () => {
  test("selects only the stable subject code, not a display name", () => {
    expect(filterSubjectHistory(records, "MAT-01").map((record) => record.id)).toEqual(["1"]);
    expect(filterSubjectHistory(records, "Matemáticas")).toEqual([]);
  });

  test("switching subjects does not retain the previous subject's records", () => {
    filterSubjectHistory(records, "MAT-01");
    expect(filterSubjectHistory(records, "MAT-02").map((record) => record.id)).toEqual(["2"]);
  });

  test("a subject without attendance has an empty history", () => {
    expect(filterSubjectHistory(records, "MAT-03")).toEqual([]);
  });

  test("filtering does not mutate attendance data", () => {
    const before = structuredClone(records);
    filterSubjectHistory(records, "MAT-02");
    expect(records).toEqual(before);
    expect(filterSubjectHistory(records, null)).toEqual(before);
  });
});
