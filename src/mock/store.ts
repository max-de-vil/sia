import * as seed from "./seed";
import type {
  Admin,
  AttendanceRecord,
  Carrera,
  Enrollment,
  Grupo,
  Schedule,
  Student,
  Subject,
  Teacher,
} from "@/types";

const KEY = "uni.attn.db.v1";

export interface DB {
  carreras: Carrera[];
  grupos: Grupo[];
  students: Student[];
  teachers: Teacher[];
  admins: Admin[];
  subjects: Subject[];
  schedules: Schedule[];
  enrollments: Enrollment[];
  attendance: AttendanceRecord[];
}

function load(): DB {
  if (typeof localStorage === "undefined") return seedDB();
  const raw = localStorage.getItem(KEY);
  if (!raw) {
    const db = seedDB();
    save(db);
    return db;
  }
  try {
    return JSON.parse(raw) as DB;
  } catch {
    const db = seedDB();
    save(db);
    return db;
  }
}

function seedDB(): DB {
  return {
    carreras: [...seed.carreras],
    grupos: [...seed.grupos],
    students: [...seed.students],
    teachers: [...seed.teachers],
    admins: [...seed.admins],
    subjects: [...seed.subjects],
    schedules: [...seed.schedules],
    enrollments: [...seed.enrollments],
    attendance: [...seed.attendance],
  };
}

function save(db: DB) {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(db));
}

let _db: DB | null = null;
export function db(): DB {
  if (!_db) _db = load();
  return _db;
}
export function persist() {
  if (_db) save(_db);
}
export function reset() {
  _db = seedDB();
  save(_db);
}
