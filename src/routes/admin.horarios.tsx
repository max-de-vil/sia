import { createFileRoute } from "@tanstack/react-router";
import { adminService } from "@/services/adminService";
import { Card } from "@/components/ui/card";
export const Route = createFileRoute("/admin/horarios")({ component: () => <List /> });
function List() {
  const items = adminService.listSchedules();
  return (
    <Card className="p-6">
      <table className="w-full text-sm">
        <thead><tr className="border-b border-border text-left text-xs uppercase text-muted-foreground">
          <th className="py-2 pr-4">Materia</th><th className="py-2 pr-4">Día</th><th className="py-2 pr-4">Inicio</th><th className="py-2 pr-4">Fin</th><th className="py-2 pr-4">Aula</th>
        </tr></thead>
        <tbody>
          {items.map((h, i) => (
            <tr key={i} className="border-b border-border/60">
              <td className="py-2 pr-4 font-mono">{h.materia_clave}</td><td className="py-2 pr-4 capitalize">{h.dia}</td><td className="py-2 pr-4">{h.hora_inicio}</td><td className="py-2 pr-4">{h.hora_fin}</td><td className="py-2 pr-4">{h.aula}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
