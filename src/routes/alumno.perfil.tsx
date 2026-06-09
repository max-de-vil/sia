import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { getStudent } from "@/services/studentService";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LogOut } from "lucide-react";

export default function PerfilPage() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  if (!user) return null;
  const s = getStudent(user.code);
  if (!s) return <p>—</p>;

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="p-6 lg:col-span-2 space-y-6">
        <div>
          <h3 className="text-lg font-semibold">Información institucional</h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 text-sm">
            <Info k="Nombre" v={`${s.nombre} ${s.apellido_paterno} ${s.apellido_materno}`} />
            <Info k="Código" v={s.codigo} />
            <Info k="Correo" v={s.correo} />
            <Info k="Carrera" v={s.carrera} />
            <Info k="Semestre" v={String(s.grado)} />
            <Info k="Grupo" v={s.grupo} />
            <Info k="Turno" v={s.turno} />
            <Info k="Estatus" v={s.estatus} />
          </div>
        </div>
        <div>
          <h3 className="text-lg font-semibold">Contacto de emergencia</h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-3 text-sm">
            <Info k="Tutor" v={s.tutor_nombre || "No registrado"} />
            <Info k="Parentesco" v={s.tutor_parentesco || "No registrado"} />
            <Info k="Teléfono" v={s.tutor_telefono || "No registrado"} />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Si tus datos son incorrectos, solicita la actualización en Control Escolar.
          </p>
        </div>
      </Card>
      <Card className="p-6 flex flex-col">
        <h3 className="text-lg font-semibold">Sesión</h3>
        <p className="mt-2 text-sm text-muted-foreground">Cierra tu sesión cuando termines de usar el sistema.</p>
        <Button onClick={() => { logout(); nav("/login"); }} variant="outline" className="mt-auto">
          <LogOut className="h-4 w-4 mr-2" /> Cerrar sesión
        </Button>
      </Card>
    </div>
  );
}

function Info({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-xl border border-border bg-muted/30 p-3">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{k}</p>
      <p className="mt-1 font-medium">{v}</p>
    </div>
  );
}
