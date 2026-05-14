import { createFileRoute } from "@tanstack/react-router";
import { adminService } from "@/services/adminService";
import { Card } from "@/components/ui/card";
export const Route = createFileRoute("/admin/grupos")({ component: () => <List /> });
function List() {
  const items = adminService.listGrupos();
  return (
    <Card className="p-6">
      <table className="w-full text-sm">
        <thead><tr className="border-b border-border text-left text-xs uppercase text-muted-foreground">
          <th className="py-2 pr-4">Grupo</th><th className="py-2 pr-4">Carrera</th><th className="py-2 pr-4">Semestre</th><th className="py-2 pr-4">Turno</th>
        </tr></thead>
        <tbody>
          {items.map((g, i) => (
            <tr key={i} className="border-b border-border/60">
              <td className="py-2 pr-4">{g.grupo}</td><td className="py-2 pr-4">{g.carrera}</td><td className="py-2 pr-4">{g.semestre}</td><td className="py-2 pr-4 capitalize">{g.turno}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
