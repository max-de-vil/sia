import { createFileRoute } from "@tanstack/react-router";
import { adminService } from "@/services/adminService";
import { Card } from "@/components/ui/card";
export const Route = createFileRoute("/admin/materias")({ component: () => <List /> });
function List() {
  const items = adminService.listSubjects();
  return (
    <Card className="p-6">
      <table className="w-full text-sm">
        <thead><tr className="border-b border-border text-left text-xs uppercase text-muted-foreground">
          <th className="py-2 pr-4">Clave</th><th className="py-2 pr-4">Nombre</th><th className="py-2 pr-4">Carrera</th><th className="py-2 pr-4">Sem</th><th className="py-2 pr-4">Grupo</th><th className="py-2 pr-4">Profesor</th><th className="py-2 pr-4">Aula</th>
        </tr></thead>
        <tbody>
          {items.map((s) => (
            <tr key={s.clave_materia} className="border-b border-border/60">
              <td className="py-2 pr-4 font-mono">{s.clave_materia}</td><td className="py-2 pr-4">{s.nombre}</td><td className="py-2 pr-4">{s.carrera}</td><td className="py-2 pr-4">{s.semestre}</td><td className="py-2 pr-4">{s.grupo}</td><td className="py-2 pr-4 font-mono text-xs">{s.profesor_codigo}</td><td className="py-2 pr-4">{s.aula}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
