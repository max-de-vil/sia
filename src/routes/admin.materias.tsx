import { useDbVersion } from "@/lib/dataStore";

import { adminService } from "@/services/adminService";
import { displaySubjectCode } from "@/utils/catalogIdentity";
import { Card } from "@/components/ui/card";
export default function List() {
  useDbVersion();
  const items = adminService.listSubjects();
  return (
    <Card className="p-6">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs uppercase text-muted-foreground">
            <th className="py-2 pr-4">CRN</th>
            <th className="py-2 pr-4">Nombre</th>
            <th className="py-2 pr-4">Carrera</th>
            <th className="py-2 pr-4">Sem</th>
          </tr>
        </thead>
        <tbody>
          {items.map((s) => (
            <tr
              key={s.carrera + s.semestre + s.clave_materia}
              className="border-b border-border/60"
            >
              <td className="py-2 pr-4 font-mono">{displaySubjectCode(s)}</td>
              <td className="py-2 pr-4">{s.nombre}</td>
              <td className="py-2 pr-4">{s.carrera}</td>
              <td className="py-2 pr-4">{s.semestre}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
