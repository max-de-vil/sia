import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { adminService } from "@/services/adminService";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/admin/usuarios")({ component: Page });

function Page() {
  const [q, setQ] = useState("");
  const students = adminService.listStudents().filter((s) => `${s.codigo} ${s.nombre} ${s.apellido_paterno}`.toLowerCase().includes(q.toLowerCase()));
  const teachers = adminService.listTeachers().filter((t) => `${t.codigo} ${t.nombre} ${t.apellido_paterno}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <Card className="p-6">
      <Input placeholder="Buscar por código o nombre…" value={q} onChange={(e) => setQ(e.target.value)} className="mb-4 max-w-md" />
      <Tabs defaultValue="alumnos">
        <TabsList>
          <TabsTrigger value="alumnos">Alumnos ({students.length})</TabsTrigger>
          <TabsTrigger value="profesores">Profesores ({teachers.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="alumnos">
          <Table headers={["Código", "Nombre", "Carrera", "Sem", "Grupo", "Turno", "Estatus"]}
            rows={students.map((s) => [s.codigo, `${s.nombre} ${s.apellido_paterno} ${s.apellido_materno}`, s.carrera, s.grado, s.grupo, s.turno, s.estatus])} />
        </TabsContent>
        <TabsContent value="profesores">
          <Table headers={["Código", "Nombre", "Departamento", "Correo", "Estatus"]}
            rows={teachers.map((t) => [t.codigo, `${t.nombre} ${t.apellido_paterno} ${t.apellido_materno}`, t.departamento, t.correo, t.estatus])} />
        </TabsContent>
      </Tabs>
    </Card>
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
