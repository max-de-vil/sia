import { test, expect } from "bun:test";
import { catalogCodeForWrite } from "./catalogIdentity.ts";
import { referenceFor } from "./scheduleRules.ts";
test("CRN ausente se envía como NULL y nunca como UUID interno", () => {
  expect(catalogCodeForWrite({ catalog_code: null, clave_materia: "assignment-uuid" })).toBeNull();
  expect(catalogCodeForWrite({ catalog_code: "", clave_materia: "subject-uuid" })).toBeNull();
  expect(
    catalogCodeForWrite({ catalog_code: " CRN-REAL ", clave_materia: "assignment-uuid" }),
  ).toBe("CRN-REAL");
});
test("referencia sin CRN usa UUID estable sin mezclar materias ni imparticiones", () => {
  expect(referenceFor("subject-1", null, null)).toBe("subject-1");
  expect(referenceFor("subject-2", null, null)).not.toBe(referenceFor("subject-1", null, null));
  expect(referenceFor("subject-1", "assignment-1", null)).toBe("assignment-1");
  expect(referenceFor("subject-1", "assignment-2", null)).not.toBe(
    referenceFor("subject-1", "assignment-1", null),
  );
  expect(referenceFor("subject-1", null, "CRN-REAL")).toBe("CRN-REAL");
});
