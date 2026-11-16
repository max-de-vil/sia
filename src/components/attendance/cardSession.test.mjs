import { test } from "node:test";
import assert from "node:assert/strict";
import {
  orderedRoster,
  dailyStatuses,
  attendanceSummary,
  createSelectionWriter,
} from "./cardSession.ts";

const students = [
  { codigo: "2", apellido_paterno: "Zúñiga", apellido_materno: "Ramos", nombre: "Ana" },
  { codigo: "1", apellido_paterno: "Álvarez", apellido_materno: "López", nombre: "Luis" },
  { codigo: "3", apellido_paterno: "Álvarez", apellido_materno: "López", nombre: "Ana" },
];
const params = {
  alumno_codigo: "1",
  materia_clave: "MAT",
  fecha: "2026-11-16",
  estado: "asistencia",
  registrado_por: "PROF",
};

test("list order follows paternal surname, maternal surname and name without mutating input", () => {
  assert.deepEqual(
    orderedRoster(students).map((s) => s.codigo),
    ["3", "1", "2"],
  );
  assert.deepEqual(
    students.map((s) => s.codigo),
    ["2", "1", "3"],
  );
});

test("preloads only the selected subject and date including justified status", () => {
  const records = [
    { ...params, id: "a", estado: "justificada" },
    { ...params, id: "b", alumno_codigo: "2", materia_clave: "OTHER", estado: "falta" },
    { ...params, id: "c", alumno_codigo: "3", fecha: "2026-11-15", estado: "falta" },
  ];
  assert.deepEqual([...dailyStatuses(records, "MAT", "2026-11-16")], [["1", "justificada"]]);
});

test("pending students never count as absences and foreign students are excluded", () => {
  assert.deepEqual(
    attendanceSummary(
      students,
      new Map([
        ["1", "asistencia"],
        ["outside", "falta"],
      ]),
    ),
    { pending: 2, present: 1, absent: 0, justified: 0 },
  );
});

test("existing statuses stay present, absent or justified until explicitly corrected", () => {
  assert.deepEqual(
    attendanceSummary(
      students,
      new Map([
        ["1", "asistencia"],
        ["2", "falta"],
        ["3", "justificada"],
      ]),
    ),
    { pending: 0, present: 1, absent: 1, justified: 1 },
  );
});

test("double submission is blocked while writing and passes exact student, subject, date, teacher", async () => {
  let release;
  const calls = [];
  const writer = createSelectionWriter(async (value) => {
    calls.push(value);
    return await new Promise((resolve) => {
      release = resolve;
    });
  });
  const first = writer(params);
  assert.deepEqual(await writer(params), { saved: false });
  assert.deepEqual(calls, [params]);
  release("stored");
  assert.deepEqual(await first, { saved: true, result: "stored" });
});

test("failed writes report failure and permit a retry rather than false completion", async () => {
  let attempts = 0;
  const writer = createSelectionWriter(async () => {
    if (++attempts === 1) throw new Error("RLS denied");
    return "stored";
  });
  await assert.rejects(writer(params), /RLS denied/);
  assert.deepEqual(await writer(params), { saved: true, result: "stored" });
  assert.equal(attempts, 2);
});

test("corrections reuse identical composite key and current teacher", async () => {
  const calls = [];
  const writer = createSelectionWriter(async (value) => {
    calls.push(value);
    return value;
  });
  for (const estado of ["asistencia", "falta", "asistencia"]) await writer({ ...params, estado });
  assert.deepEqual(
    calls.map(({ estado, ...key }) => key),
    Array(3).fill({
      alumno_codigo: "1",
      materia_clave: "MAT",
      fecha: "2026-11-16",
      registrado_por: "PROF",
    }),
  );
  assert.deepEqual(
    calls.map((c) => c.estado),
    ["asistencia", "falta", "asistencia"],
  );
});
