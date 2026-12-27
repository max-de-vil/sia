import { test, expect, afterAll } from "bun:test";
import { PGlite } from "@electric-sql/pglite";
import { readFile, appendFile, writeFile } from "node:fs/promises";
const sql = await readFile(new URL("../0014_schedule_assignments.sql", import.meta.url), "utf8");
const schema = await readFile(new URL("../schema.sql", import.meta.url), "utf8");
let pg;
const uuid = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
async function start() {
  pg = new PGlite();
  const originalExec = pg.exec.bind(pg);
  if (process.env.SIA_FIXTURE_FILE) {
    await writeFile(process.env.SIA_FIXTURE_FILE, "");
    pg.exec = async (text, options) => {
      await appendFile(process.env.SIA_FIXTURE_FILE, text + "\n;\n");
      return originalExec(text, options);
    };
  }
  await pg.exec(
    `create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text);create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;create function auth.role() returns text language sql stable as $$select 'authenticated'::text$$;create function auth.jwt() returns jsonb language sql stable as $$select '{}'::jsonb$$;grant usage on schema public,auth to authenticated;`,
  );
  await pg.exec(schema.replace('create extension if not exists "pgcrypto";', ""));
  for (let n = 2; n <= 13; n++) {
    if (n === 8)
      await pg.exec("alter type public.role_enum add value if not exists 'control_escolar'");
    const names = {
      2: "auth_link",
      3: "auth_profile_link_by_email",
      4: "import_helpers",
      5: "fix_students_self_rls",
      6: "fix_teacher_reads",
      7: "fix_student_reads",
      8: "control_escolar_role",
      9: "add_student_tutor_contact_fields",
      10: "harden_rpcs_and_pii",
      11: "rate_limits",
      12: "lock_down_enumeration_rpcs",
      13: "fix_attendance_teacher_update",
    };
    await pg.exec(
      await readFile(
        new URL(`../${String(n).padStart(4, "0")}_${names[n]}.sql`, import.meta.url),
        "utf8",
      ),
    );
  }
  await pg.exec(`grant select,insert,update,delete on all tables in schema public to authenticated;revoke select on profiles from authenticated;grant select(id,code,role,first_name,last_name_paternal,last_name_maternal,active,auth_user_id,activated_at,created_at,updated_at) on profiles to authenticated;
 insert into auth.users(id,email) values('${uuid(1)}','admin@test.invalid'),('${uuid(2)}','teacher@test.invalid'),('${uuid(3)}','student@test.invalid'),('${uuid(4)}','other@test.invalid');
 insert into profiles(id,auth_user_id,code,email,role,first_name,last_name_paternal) values('${uuid(1)}','${uuid(1)}','ADMIN','admin@test.invalid','admin','Administrador','Prueba'),('${uuid(2)}','${uuid(2)}','TEACHER','teacher@test.invalid','teacher','Docente','Prueba'),('${uuid(3)}','${uuid(3)}','STUDENT','student@test.invalid','student','Alumno','Prueba'),('${uuid(4)}','${uuid(4)}','OTHER','other@test.invalid','teacher','Otro','Prueba');
 insert into careers(id,code,name) values('${uuid(10)}','BGUDG','Programa de prueba');insert into groups(id,name,career_id,semester,shift) values('${uuid(11)}','B','${uuid(10)}',6,'morning'),('${uuid(12)}','C','${uuid(10)}',6,'morning');
 insert into teachers(id,profile_id) values('${uuid(20)}','${uuid(2)}'),('${uuid(21)}','${uuid(4)}');insert into students(id,profile_id,career_id,group_id,semester,shift) values('${uuid(30)}','${uuid(3)}','${uuid(10)}','${uuid(11)}',6,'morning');
 insert into subjects(id,code,name,career_id,semester,teacher_id,group_id,classroom) values('${uuid(40)}','MAT','Análisis de Fourier','${uuid(10)}',6,'${uuid(20)}','${uuid(11)}','CATALOGO-DISTINTO'),('${uuid(41)}','OTRA','Otra materia','${uuid(10)}',6,'${uuid(20)}','${uuid(11)}','A-2');
 insert into schedules(id,subject_id,day_of_week,start_time,end_time,classroom) values('${uuid(50)}','${uuid(40)}','monday','08:00','09:00','BLOQUE-ORIGINAL'),('${uuid(51)}','${uuid(41)}','tuesday','08:00','09:00','A-2');
 insert into enrollments(id,student_id,subject_id) values('${uuid(60)}','${uuid(30)}','${uuid(40)}'),('${uuid(61)}','${uuid(30)}','${uuid(41)}');
 insert into attendances(id,student_id,subject_id,attendance_date,status,registered_by) values('${uuid(70)}','${uuid(30)}','${uuid(40)}','2026-01-01','present','${uuid(20)}');`);
  if (process.env.SIA_FIXTURE_FILE) pg.exec = originalExec;
}
async function actor(id) {
  await pg.exec("reset role");
  await pg.query(`select set_config('request.jwt.claim.sub',$1,false)`, [id]);
  await pg.exec("set role authenticated");
}
async function owner() {
  await pg.exec("reset role");
}
async function scalar(query, args = []) {
  const r = await pg.query(query, args);
  return Object.values(r.rows[0])[0];
}
async function draft({
  assignment = null,
  revision = null,
  expected = 0,
  subject = uuid(40),
  group = uuid(11),
  teacher = uuid(20),
  room,
  start = "10:00",
  end = "11:00",
  day = "wednesday",
} = {}) {
  return scalar(`select save_assignment_draft($1,$2,$3,$4,$5,$6,$7,$8,'', $9::jsonb)`, [
    assignment,
    revision,
    expected,
    subject,
    group,
    teacher,
    period,
    from,
    JSON.stringify([
      { day_of_week: day, start_time: start, end_time: end, classroom_id: room || room1 },
    ]),
  ]);
}
let period, room1, room2, from;
test("migración/RLS/flujo en PostgreSQL en memoria (sin Supabase real)", async () => {
  await start();
  const before = (
    await pg.query(
      "select id,student_id,subject_id,attendance_date,status,registered_by,check_in_time from attendances",
    )
  ).rows;
  await pg.exec(sql);
  await pg.exec(sql);
  expect(
    (
      await pg.query(
        "select id,student_id,subject_id,attendance_date,status,registered_by,check_in_time from attendances",
      )
    ).rows,
  ).toEqual(before);
  expect(await scalar("select count(*)::int from teaching_assignments")).toBe(2);
  expect(await scalar("select count(*)::int from enrollments")).toBe(2);
  expect(await scalar("select count(*)::int from academic_periods")).toBe(0);
  expect(await scalar("select count(*)::int from classrooms")).toBe(0);
  expect(await scalar(`select classroom from schedules where id='${uuid(50)}'`)).toBe(
    "BLOQUE-ORIGINAL",
  );
  expect(await scalar(`select classroom from subjects where id='${uuid(40)}'`)).toBe(
    "CATALOGO-DISTINTO",
  );
  expect(
    await scalar("select count(*)::int from attendances where assignment_id is not null"),
  ).toBe(1);
  await actor(uuid(1));
  const today = new Date();
  from = new Date(today.getTime() + 86400000).toISOString().slice(0, 10);
  const to = new Date(today.getTime() + 90 * 86400000).toISOString().slice(0, 10);
  period = await scalar("select create_academic_period($1,$2,$3,$4)", [
    "TEST",
    "Periodo de prueba",
    from,
    to,
  ]);
  room1 = await scalar("select create_classroom('R1','Aula de prueba 1')");
  room2 = await scalar("select create_classroom('R2','Aula de prueba 2')");
  const legacy = await scalar(`select id from teaching_assignments where subject_id='${uuid(40)}'`);
  const r = await draft({ assignment: legacy, expected: 1 });
  await expect(draft({ assignment: legacy, revision: r, expected: 99 })).rejects.toThrow(
    "Versión obsoleta",
  );
  await actor(uuid(3));
  expect(await scalar("select count(*)::int from assignment_revisions where id=$1", [r])).toBe(0);
  expect(await scalar("select count(*)::int from schedules where revision_id=$1", [r])).toBe(0);
  await expect(scalar("select assignment_transition($1,2,'confirm','')", [r])).rejects.toThrow(
    "Sin permiso",
  );
  await actor(uuid(2));
  expect(await scalar("select count(*)::int from assignment_revisions where id=$1", [r])).toBe(0);
  await actor(uuid(1));
  await expect(scalar("select assignment_transition($1,2,'confirm','')", [r])).rejects.toThrow(
    "Transición no permitida",
  );
  await pg.query("select assignment_transition($1,2,'send','')", [r]);
  await actor(uuid(4));
  expect(await scalar("select count(*)::int from assignment_revisions where id=$1", [r])).toBe(0);
  await expect(scalar("select assignment_transition($1,2,'accept','')", [r])).rejects.toThrow(
    "Sin permiso",
  );
  await actor(uuid(2));
  await pg.query("select assignment_transition($1,2,'accept','')", [r]);
  await actor(uuid(3));
  expect(await scalar("select count(*)::int from schedules where revision_id=$1", [r])).toBe(0);
  await actor(uuid(1));
  await pg.query("select assignment_transition($1,2,'confirm','')", [r]);
  await pg.query("select assignment_transition($1,2,'confirm','')", [r]);
  expect(await scalar("select count(*)::int from enrollments")).toBe(2);
  await actor(uuid(3));
  expect(await scalar("select count(*)::int from schedules where revision_id=$1", [r])).toBe(1);
  await actor(uuid(1));
  const crossing = await draft({ subject: uuid(41) });
  await pg.query("select assignment_transition($1,1,'send','')", [crossing]);
  await actor(uuid(2));
  await pg.query("select assignment_transition($1,1,'accept','')", [crossing]);
  await actor(uuid(1));
  await expect(
    scalar("select assignment_transition($1,1,'confirm','')", [crossing]),
  ).rejects.toThrow("Solapamiento");
  await expect(
    draft({ subject: uuid(41), group: uuid(12), start: "12:00", end: "12:00" }),
  ).rejects.toThrow("Horario");
  await owner();
  expect(
    (
      await pg.query(
        "select id,student_id,subject_id,attendance_date,status,registered_by,check_in_time from attendances",
      )
    ).rows,
  ).toEqual(before);
}, 60000);

afterAll(async () => {
  if (pg) await pg.close();
});
async function newSubject(code) {
  await actor(uuid(1));
  return scalar("select save_catalog_subject($1,$2,$3,6)", [code, `Materia ${code}`, uuid(10)]);
}
async function sendAgree(r, teacher = uuid(2)) {
  await actor(uuid(1));
  await pg.query("select assignment_transition($1,1,'send','')", [r]);
  await actor(teacher);
  await pg.query("select assignment_transition($1,1,'accept','')", [r]);
  await actor(uuid(1));
}
test("conflicto de profesor con otro grupo y otra aula", async () => {
  const subject = await newSubject("TEACHER_CONFLICT");
  const r = await draft({ subject, group: uuid(12), room: room2 });
  await sendAgree(r);
  await expect(scalar("select assignment_transition($1,1,'confirm','')", [r])).rejects.toThrow(
    "Solapamiento",
  );
});
test("conflicto de grupo con otro profesor y otra aula", async () => {
  const subject = await newSubject("GROUP_CONFLICT");
  const r = await draft({ subject, teacher: uuid(21), room: room2 });
  await sendAgree(r, uuid(4));
  await expect(scalar("select assignment_transition($1,1,'confirm','')", [r])).rejects.toThrow(
    "Solapamiento",
  );
});
test("conflicto de aula con otro grupo y profesor", async () => {
  const subject = await newSubject("ROOM_CONFLICT");
  const r = await draft({ subject, group: uuid(12), teacher: uuid(21), room: room1 });
  await sendAgree(r, uuid(4));
  await expect(scalar("select assignment_transition($1,1,'confirm','')", [r])).rejects.toThrow(
    "Solapamiento",
  );
});
test("misma materia impartida en paralelo no mezcla alumnos ni historia al cambiar grupo", async () => {
  await actor(uuid(1));
  const r = await draft({ subject: uuid(40), group: uuid(12), teacher: uuid(21), room: room2 });
  await sendAgree(r, uuid(4));
  await pg.query("select assignment_transition($1,1,'confirm','')", [r]);
  const assignment = await scalar("select assignment_id from assignment_revisions where id=$1", [
    r,
  ]);
  await actor(uuid(3));
  expect(
    await scalar("select count(*)::int from schedules where assignment_id=$1", [assignment]),
  ).toBe(0);
  await owner();
  const history = (
    await pg.query("select id,assignment_id,status,attendance_date from attendances")
  ).rows;
  await pg.query("update students set group_id=$1 where id=$2", [uuid(12), uuid(30)]);
  expect(
    (await pg.query("select id,assignment_id,status,attendance_date from attendances")).rows,
  ).toEqual(history);
  await actor(uuid(3));
  expect(
    await scalar("select count(*)::int from schedules where assignment_id=$1", [assignment]),
  ).toBe(1);
  expect(await scalar("select count(*)::int from attendances")).toBe(1);
  expect(
    await scalar(
      `select count(*)::int from teaching_assignments where legacy_subject_id='${uuid(40)}'`,
    ),
  ).toBe(1);
  await owner();
  await pg.query("update students set group_id=$1 where id=$2", [uuid(11), uuid(30)]);
});
test("solicitar cambios exige observación y guardar invalida el acuerdo", async () => {
  const subject = await newSubject("CHANGES");
  const r = await draft({ subject, start: "13:00", end: "14:00" });
  await pg.query("select assignment_transition($1,1,'send','')", [r]);
  await actor(uuid(2));
  await expect(
    scalar("select assignment_transition($1,1,'request_changes','')", [r]),
  ).rejects.toThrow("Describe");
  await pg.query("select assignment_transition($1,1,'request_changes','Cambiar aula')", [r]);
  await actor(uuid(1));
  const assignment = await scalar("select assignment_id from assignment_revisions where id=$1", [
    r,
  ]);
  await draft({ assignment, revision: r, expected: 1, subject, start: "14:00", end: "15:00" });
  expect(await scalar("select status from assignment_revisions where id=$1", [r])).toBe("draft");
  await expect(scalar("select assignment_transition($1,1,'send','')", [r])).rejects.toThrow(
    "Versión obsoleta",
  );
});
test("revisión pendiente no reemplaza horario confirmado; cancelar no borra historia", async () => {
  await actor(uuid(1));
  const a = await scalar(
    `select id from teaching_assignments where legacy_subject_id='${uuid(40)}'`,
  );
  const current = await scalar("select current_revision_id from teaching_assignments where id=$1", [
    a,
  ]);
  const r = await draft({ assignment: a, expected: 2, start: "15:00", end: "16:00" });
  expect(
    await scalar("select current_revision_id from teaching_assignments where id=$1", [a]),
  ).toBe(current);
  await pg.query("select assignment_transition($1,3,'cancel','')", [r]);
  expect(
    await scalar("select current_revision_id from teaching_assignments where id=$1", [a]),
  ).toBe(current);
  await owner();
  expect(await scalar("select count(*)::int from attendances")).toBe(1);
});
test("backfill repetido no crea asignaciones legacy para nuevo catálogo", async () => {
  await owner();
  const before = await scalar("select count(*)::int from teaching_assignments");
  await pg.exec(sql);
  expect(await scalar("select count(*)::int from teaching_assignments")).toBe(before);
  expect(await scalar("select count(*)::int from careers")).toBe(1);
});

test("catálogo oficial BGUDG: 53 sin CRN, TAEV por semestre, preservación e idempotencia", async () => {
  await owner();
  const baseline = {};
  for (const table of [
    "subjects",
    "careers",
    "groups",
    "teachers",
    "students",
    "schedules",
    "enrollments",
    "attendances",
    "academic_periods",
    "classrooms",
    "teaching_assignments",
    "assignment_revisions",
  ])
    baseline[table] = (await pg.query(`select * from ${table} order by id`)).rows;
  const catalogSql = await readFile(
    new URL("../0015_bgudg_official_catalog.sql", import.meta.url),
    "utf8",
  );
  await pg.exec(catalogSql);
  await pg.exec(catalogSql);
  const official = (
    await pg.query(
      "select s.* from subjects s join bgudg_official_catalog() c on s.name=c.name and s.semester=c.semester where s.code is null order by s.semester,s.name",
    )
  ).rows;
  expect(official.length).toBe(53);
  expect([1, 2, 3, 4, 5, 6].map((n) => official.filter((s) => s.semester === n).length)).toEqual([
    8, 9, 9, 9, 9, 9,
  ]);
  expect(official.filter((s) => s.name.endsWith("(TAEV)")).map((s) => s.semester)).toEqual([
    3, 4, 5, 6,
  ]);
  const expected = JSON.parse(
    await readFile(new URL("../../docs/bgudg-catalogo-oficial.json", import.meta.url), "utf8"),
  );
  expect(
    official
      .map((s) => ({ semester: s.semester, name: s.name, code: s.code }))
      .sort((a, b) => a.semester - b.semester || a.name.localeCompare(b.name)),
  ).toEqual(expected.sort((a, b) => a.semester - b.semester || a.name.localeCompare(b.name)));
  for (const table of Object.keys(baseline)) {
    const after = (await pg.query(`select * from ${table} order by id`)).rows;
    expect(
      table === "subjects"
        ? after.filter((s) => baseline.subjects.some((old) => old.id === s.id))
        : after,
    ).toEqual(baseline[table]);
  }
  await actor(uuid(3));
  await expect(scalar("select import_bgudg_official_catalog()")).rejects.toThrow("Sin permiso");
  await actor(uuid(2));
  await expect(scalar("select import_bgudg_official_catalog()")).rejects.toThrow("Sin permiso");
  await actor(uuid(1));
  expect(await scalar("select import_bgudg_official_catalog()")).toBe(0);
  const first = official.find((s) => s.semester === 1 && s.name === "CONOCIMIENTO MATEMÁTICO I");
  expect(
    await scalar("select save_catalog_subject(null,$1,$2,1)", [
      "  conocimiento   matemático I  ",
      uuid(10),
    ]),
  ).toBe(first.id);
  await owner();
  await expect(
    pg.query("insert into subjects(code,name,career_id,semester) values(null,$1,$2,1)", [
      "conocimiento matemático i",
      uuid(10),
    ]),
  ).rejects.toThrow();
  expect(await scalar("select count(*)::int from subjects where code is null")).toBe(53);
}, 60000);
