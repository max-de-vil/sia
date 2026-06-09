import { useState } from "react";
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
import type { Student } from "@/types";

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
    `${t.codigo} ${t.nombre} ${t.apellido_paterno}`.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <Card className="p-6">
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
          <div className="mt-4 overflow-x-auto rounded-lg border border-border">
            <table className="min-w-[1200px] w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30 text-left text-xs uppercase text-muted-foreground">
                  {[
                    "Código","Nombre completo","Correo","Carrera","Grado","Grupo","Turno","Estatus",
                    "Tutor","Parentesco","Tel. tutor","Cuenta","Acciones",
                  ].map((h) => <th key={h} className="px-3 py-2">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s.codigo} className="border-b border-border/60 hover:bg-muted/20">
                    <td className="px-3 py-2 font-mono text-xs">{s.codigo}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{s.nombre} {s.apellido_paterno} {s.apellido_materno}</td>
                    <td className="px-3 py-2">{s.correo}</td>
                    <td className="px-3 py-2">{s.carrera}</td>
                    <td className="px-3 py-2">{s.grado}</td>
                    <td className="px-3 py-2">{s.grupo}</td>
                    <td className="px-3 py-2 capitalize">{s.turno}</td>
                    <td className="px-3 py-2">
                      <Badge variant={s.estatus === "activo" ? "default" : "secondary"}>{s.estatus}</Badge>
                    </td>
                    <td className="px-3 py-2">{s.tutor_nombre || <span className="text-muted-foreground">—</span>}</td>
                    <td className="px-3 py-2">{s.tutor_parentesco || <span className="text-muted-foreground">—</span>}</td>
                    <td className="px-3 py-2">{s.tutor_telefono || <span className="text-muted-foreground">—</span>}</td>
                    <td className="px-3 py-2">
                      <Badge variant={s.activated ? "default" : "outline"}>
                        {s.activated ? "Activada" : "No activada"}
                      </Badge>
                    </td>
                    <td className="px-3 py-2">
                      <Button size="sm" variant="outline" onClick={() => setEditing(s)}>
                        <Pencil className="h-3 w-3 mr-1" /> Tutor
                      </Button>
                    </td>
                  </tr>
                ))}
                {students.length === 0 && (
                  <tr><td colSpan={13} className="py-6 text-center text-sm text-muted-foreground">Sin resultados</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="profesores">
          <Table
            headers={["Código", "Nombre", "Departamento", "Correo", "Estatus"]}
            rows={teachers.map((t) => [t.codigo, `${t.nombre} ${t.apellido_paterno} ${t.apellido_materno}`, t.departamento, t.correo, t.estatus])}
          />
        </TabsContent>
      </Tabs>

      <EditTutorDialog student={editing} onClose={() => setEditing(null)} />
    </Card>
  );
}

function EditTutorDialog({ student, onClose }: { student: Student | null; onClose: () => void }) {
  const [nombre, setNombre] = useState("");
  const [parentesco, setParentesco] = useState("");
  const [telefono, setTelefono] = useState("");
  const [saving, setSaving] = useState(false);

  // Reset when student changes
  if (student && nombre === "" && parentesco === "" && telefono === "" && (student.tutor_nombre || student.tutor_parentesco || student.tutor_telefono)) {
    setNombre(student.tutor_nombre || "");
    setParentesco(student.tutor_parentesco || "");
    setTelefono(student.tutor_telefono || "");
  }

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

function Table({ headers, rows }: { headers: string[]; rows: any[][] }) {
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full text-sm">
        <thead><tr className="border-b border-border text-left text-xs uppercase text-muted-foreground">
          {headers.map((h) => <th key={h} className="py-2 pr-4">{h}</th>)}
        </tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-border/60">
              {r.map((c, j) => <td key={j} className="py-2 pr-4">{String(c)}</td>)}
            </tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={headers.length} className="py-6 text-center text-sm text-muted-foreground">Sin resultados</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
