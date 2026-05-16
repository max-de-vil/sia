import { Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { useDbVersion } from "@/lib/dataStore";
import { statsForTeacher } from "@/services/teacherService";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";

export default function Clases() {
  const { user } = useAuth();
  useDbVersion(); // re-render cuando el bootstrap (Supabase) llena el store
  if (!user) return null;
  const stats = statsForTeacher(user.code);
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {stats.map(({ subject, totalStudents, avgPercent, riskCount }) => (
        <Card key={subject.clave_materia} className="p-5">
          <p className="text-xs text-muted-foreground">{subject.clave_materia}</p>
          <h3 className="mt-1 text-lg font-semibold">{subject.nombre}</h3>
          <p className="text-sm text-muted-foreground">Grupo {subject.grupo} · Aula {subject.aula}</p>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <Stat label="Alumnos" v={totalStudents} />
            <Stat label="Promedio" v={`${avgPercent}%`} />
            <Stat label="En riesgo" v={riskCount} danger />
          </div>
          <Link to={`/profesor/clase/${subject.clave_materia}`} className="mt-4 block">
            <Button className="w-full bg-gold text-black hover:bg-gold/90">
              Pase de lista <ArrowRight className="ml-1 h-3 w-3" />
            </Button>
          </Link>
        </Card>
      ))}
    </div>
  );
}

function Stat({ label, v, danger }: { label: string; v: any; danger?: boolean }) {
  return (
    <div className={`rounded-lg p-2 ${danger ? "bg-[color:var(--danger)]/10 text-[color:var(--danger)]" : "bg-muted"}`}>
      <p className="text-base font-bold">{v}</p>
      <p className="text-[10px] text-muted-foreground">{label}</p>
    </div>
  );
}
