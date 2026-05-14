import { createFileRoute } from "@tanstack/react-router";
import { adminService } from "@/services/adminService";
import { Card } from "@/components/ui/card";
export const Route = createFileRoute("/admin/carreras")({ component: () => <List /> });
function List() {
  const items = adminService.listCarreras();
  return (
    <Card className="p-6">
      <table className="w-full text-sm">
        <thead><tr className="border-b border-border text-left text-xs uppercase text-muted-foreground">
          <th className="py-2 pr-4">Clave</th><th className="py-2 pr-4">Nombre</th><th className="py-2 pr-4">Coordinador</th><th className="py-2 pr-4">Departamento</th>
        </tr></thead>
        <tbody>
          {items.map((c) => (
            <tr key={c.clave} className="border-b border-border/60">
              <td className="py-2 pr-4 font-mono">{c.clave}</td><td className="py-2 pr-4">{c.nombre}</td><td className="py-2 pr-4">{c.coordinador}</td><td className="py-2 pr-4">{c.departamento}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
