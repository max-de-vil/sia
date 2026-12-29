import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Pencil } from "lucide-react";

import { adminService } from "@/services/adminService";
import { db, useDbVersion } from "@/lib/dataStore";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import type { Student, Teacher } from "@/types";

export default function Page() {
  useDbVersion();
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Student | null>(null);

  const students = adminService.listStudents().filter((s) =>
    `${s.codigo} ${s.nombre} ${s.apellido_paterno} ${s.apellido_materno} ${s.correo}`
      .toLowerCase()
      .includes(q.toLowerCase()),
  );
  const teachers = adminService.listTeachers().filter((t) =>
    `${t.codigo} ${t.nombre} ${t.apellido_paterno} ${t.apellido_materno} ${t.correo}`
      .toLowerCase()
      .includes(q.toLowerCase()),
  );

  const studentColumns: Column<Student>[] = [
    { header: "Código", width: 130, numeric: true, value: (s) => s.codigo },
    { header: "Nombre completo", width: 250, value: (s) => fullName(s) },
    { header: "Correo", width: 250, value: (s) => s.correo },
    { header: "Verificación", width: 140, align: "center", render: (s) => <VerificationBadge activated={s.activated} /> },
    { header: "Carrera", width: 110, value: (s) => s.carrera },
    { header: "Grado", width: 80, align: "center", value: (s) => (s.grado == null ? "" : String(s.grado)) },
    { header: "Grupo", width: 80, align: "center", value: (s) => s.grupo },
    { header: "Turno", width: 120, value: (s) => capitalize(s.turno) },
    { header: "Tutor", width: 230, value: (s) => s.tutor_nombre || "" },
    { header: "Parentesco", width: 120, value: (s) => s.tutor_parentesco || "" },
    { header: "Tel. tutor", width: 130, numeric: true, value: (s) => s.tutor_telefono || "" },
    {
      header: "Acciones",
      width: 120,
      align: "center",
      render: (s) => (
        <Button size="sm" variant="outline" onClick={() => setEditing(s)}>
          <Pencil className="mr-1 h-3 w-3" /> Tutor
        </Button>
      ),
    },
  ];
  const teacherColumns: Column<Teacher>[] = [
    { header: "Código", width: 130, numeric: true, value: (t) => t.codigo },
    { header: "Nombre completo", width: 340, value: (t) => fullName(t) },
    { header: "Correo", width: 280, value: (t) => t.correo },
    { header: "Verificación", width: 140, align: "center", render: (t) => <VerificationBadge activated={t.activated} /> },
    { header: "Departamento", width: 300, value: (t) => t.departamento },
  ];

  return (
    <Card className="admin-users p-4 sm:p-6">
      <Input
        placeholder="Buscar por código, nombre o correo…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="mb-4 max-w-md"
      />
      <Tabs defaultValue="alumnos">
        <TabsList>
          <TabsTrigger value="alumnos">Alumnos ({students.length})</TabsTrigger>
          <TabsTrigger value="profesores">Profesores ({teachers.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="alumnos">
          {/* Móvil: tarjetas */}
          <div className="mt-4 grid gap-3 md:hidden">
            {students.map((s) => (
              <div key={s.codigo} className="admin-user-card rounded-xl border border-border bg-card p-4">
                <UserCardHeader name={fullName(s)} code={s.codigo} activated={s.activated} />
                <p className="mt-1 break-all text-xs text-muted-foreground">{s.correo}</p>
                <div className="mt-3 flex flex-wrap gap-1 text-[11px]">
                  <Badge variant="secondary">{s.carrera}</Badge>
                  <Badge variant="outline">{s.grado}° {s.grupo}</Badge>
                  <Badge variant="outline">{capitalize(s.turno)}</Badge>
                </div>
                <div className="mt-3 rounded-lg bg-muted/40 p-2 text-xs">
                  <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Contacto de emergencia</p>
                  <p><span className="text-muted-foreground">Tutor:</span> {s.tutor_nombre || "—"}</p>
                  <p><span className="text-muted-foreground">Parentesco:</span> {s.tutor_parentesco || "—"}</p>
                  <p><span className="text-muted-foreground">Teléfono:</span> {s.tutor_telefono || "—"}</p>
                </div>
                <Button size="sm" variant="outline" className="mt-3 w-full" onClick={() => setEditing(s)}>
                  <Pencil className="mr-1 h-3 w-3" /> Editar tutor
                </Button>
              </div>
            ))}
            {students.length === 0 && <EmptyResults />}
          </div>

          {/* Escritorio: tabla */}
          <UsersTable columns={studentColumns} rows={students} rowKey={(s) => s.codigo} />
        </TabsContent>

        <TabsContent value="profesores">
          {/* Móvil: tarjetas */}
          <div className="mt-4 grid gap-3 md:hidden">
            {teachers.map((t) => (
              <div key={t.codigo} className="admin-user-card rounded-xl border border-border bg-card p-4">
                <UserCardHeader name={fullName(t)} code={t.codigo} activated={t.activated} />
                <p className="mt-1 break-all text-xs text-muted-foreground">{t.correo}</p>
                {t.departamento && (
                  <div className="mt-3 flex flex-wrap gap-1 text-[11px]">
                    <Badge variant="secondary">{t.departamento}</Badge>
                  </div>
                )}
              </div>
            ))}
            {teachers.length === 0 && <EmptyResults />}
          </div>

          {/* Escritorio: tabla */}
          <UsersTable columns={teacherColumns} rows={teachers} rowKey={(t) => t.codigo} />
        </TabsContent>
      </Tabs>

      <EditTutorDialog student={editing} onClose={() => setEditing(null)} />
    </Card>
  );
}

type Column<T> = {
  header: string;
  /** Ancho fijo en px: todas las filas quedan alineadas y del mismo alto. */
  width: number;
  align?: "left" | "center";
  /** Códigos y teléfonos: misma tipografía, cifras del mismo ancho. */
  numeric?: boolean;
  /** Texto plano: se recorta con «…» y se muestra completo al pasar el cursor. */
  value?: (row: T) => string;
  render?: (row: T) => ReactNode;
};

function UsersTable<T>({ columns, rows, rowKey }: { columns: Column<T>[]; rows: T[]; rowKey: (row: T) => string }) {
  const minWidth = columns.reduce((total, c) => total + c.width, 0);
  return (
    <div className="admin-users-table-wrap mt-4 hidden overflow-x-auto rounded-xl border border-border md:block">
      <table className="admin-users-table w-full table-fixed text-sm" style={{ minWidth }}>
        <colgroup>
          {columns.map((c) => <col key={c.header} style={{ width: c.width }} />)}
        </colgroup>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.header} className={c.align === "center" ? "text-center" : "text-left"}>{c.header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((c) => {
                const text = c.value?.(row);
                return (
                  <td
                    key={c.header}
                    title={text || undefined}
                    className={[c.align === "center" ? "text-center" : "text-left", c.numeric ? "is-numeric" : ""].join(" ")}
                  >
                    {c.render ? c.render(row) : text ? text : <span className="text-muted-foreground">—</span>}
                  </td>
                );
              })}
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={columns.length} className="text-center text-muted-foreground">Sin resultados</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function VerificationBadge({ activated }: { activated?: boolean }) {
  return (
    <span className={`admin-verify-badge ${activated ? "is-active" : "is-inactive"}`}>
      {activated ? "ACTIVADA" : "INACTIVADA"}
    </span>
  );
}

function UserCardHeader({ name, code, activated }: { name: string; code: string; activated?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="font-semibold leading-tight">{name}</p>
        <p className="font-mono text-[11px] text-muted-foreground">{code}</p>
      </div>
      <VerificationBadge activated={activated} />
    </div>
  );
}

function EmptyResults() {
  return <p className="py-6 text-center text-sm text-muted-foreground">Sin resultados</p>;
}

function fullName(p: { nombre: string; apellido_paterno: string; apellido_materno?: string | null }) {
  return [p.nombre, p.apellido_paterno, p.apellido_materno].filter(Boolean).join(" ");
}

function capitalize(value?: string | null) {
  if (!value) return "";
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

function EditTutorDialog({ student, onClose }: { student: Student | null; onClose: () => void }) {
  const [nombre, setNombre] = useState("");
  const [parentesco, setParentesco] = useState("");
  const [telefono, setTelefono] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setNombre(student?.tutor_nombre || "");
    setParentesco(student?.tutor_parentesco || "");
    setTelefono(student?.tutor_telefono || "");
  }, [student]);

  async function save() {
    if (!student) return;
    setSaving(true);
    try {
      await adminService.updateStudentTutor(student.codigo, nombre || null, parentesco || null, telefono || null);
      toast.success("Datos del tutor actualizados");
      onClose();
      setNombre(""); setParentesco(""); setTelefono("");
    } catch (e: any) {
      toast.error(e?.message || "Error al actualizar");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={!!student} onOpenChange={(o) => { if (!o) { onClose(); setNombre(""); setParentesco(""); setTelefono(""); } }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Contacto de emergencia · {student?.nombre} {student?.apellido_paterno}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Nombre del tutor</Label>
            <Input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Opcional" />
          </div>
          <div>
            <Label>Parentesco</Label>
            <Input value={parentesco} onChange={(e) => setParentesco(e.target.value)} placeholder="Madre, padre, tutor…" />
          </div>
          <div>
            <Label>Teléfono</Label>
            <Input value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="Opcional" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button onClick={save} disabled={saving}>{saving ? "Guardando…" : "Guardar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
