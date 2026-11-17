import { Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { statsForStudent } from "@/services/studentService";
import { standingFor } from "@/utils/attendanceRules";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/dataStore";

export default function MateriasPage() {
  const { user } = useAuth();
  if (!user) return null;
  const stats = statsForStudent(user.code);
  const teachers = db().teachers;

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {stats.map(({ subject, percent, asistencias, faltas, justificadas, total, schedule }) => {
        const t = teachers.find((tt) => tt.codigo === subject.profesor_codigo);
        const st = standingFor(percent);
        return (
          <Card key={subject.clave_materia} className="p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs text-muted-foreground">{subject.clave_materia}</p>
                <h3 className="mt-1 text-base font-semibold">{subject.nombre}</h3>
              </div>
              <span className={`rounded-full px-2 py-0.5 text-xs ${st.bg} ${st.color}`}>
                {percent}%
              </span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Prof. {t ? `${t.nombre} ${t.apellido_paterno}` : "—"} · Aula {subject.aula}
            </p>
            <Progress value={percent} className="mt-4 h-2" />
            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
              <Mini label="Asistencias" v={asistencias} c="text-[color:var(--success)]" />
              <Mini label="Faltas" v={faltas} c="text-[color:var(--danger)]" />
              <Mini label="Justif." v={justificadas} c="text-[color:var(--warning)]" />
            </div>
            <div className="mt-3 border-t border-border pt-3">
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1">
                Horario
              </p>
              <ul className="space-y-0.5 text-xs">
                {schedule.map((sc, i) => (
                  <li key={i} className="capitalize text-muted-foreground">
                    {sc.dia} · {sc.hora_inicio}–{sc.hora_fin}
                  </li>
                ))}
              </ul>
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">{total} sesiones registradas</p>
            <Button asChild variant="outline" className="mt-4 w-full">
              <Link
                to={`/alumno/historial?${new URLSearchParams({ materia: subject.clave_materia })}`}
              >
                Ver asistencia
              </Link>
            </Button>
          </Card>
        );
      })}
    </div>
  );
}

function Mini({ label, v, c }: { label: string; v: number; c: string }) {
  return (
    <div className="rounded-md bg-muted p-2">
      <p className={`text-base font-bold ${c}`}>{v}</p>
      <p className="text-[10px] text-muted-foreground">{label}</p>
    </div>
  );
}
