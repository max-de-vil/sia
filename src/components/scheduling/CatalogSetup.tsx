import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { createPeriod, createRoom, refreshAssignments } from "@/services/assignmentService";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
export function CatalogSetup() {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>, period: boolean) {
    e.preventDefault();
    if (!user || busy) return;
    const form = e.currentTarget;
    const f = new FormData(form);
    setBusy(true);
    setError("");
    try {
      if (period)
        await createPeriod(
          String(f.get("code")),
          String(f.get("name")),
          String(f.get("start")),
          String(f.get("end")),
        );
      else await createRoom(String(f.get("code")), String(f.get("name")));
      await refreshAssignments(user.role, user.code);
      form.reset();
    } catch (e) {
      setError(e instanceof Error ? e.message : String((e as { message?: string })?.message || e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card className="p-5">
      <details>
        <summary className="cursor-pointer font-semibold">Registrar periodo o aula real</summary>
        <p className="my-3 text-sm text-muted-foreground">
          No se crearán automáticamente periodos ni se corregirán las aulas del legado.
        </p>
        <div className="grid gap-5 md:grid-cols-2">
          <form className="space-y-2" onSubmit={(e) => void submit(e, true)}>
            <h3 className="font-medium">Nuevo periodo académico</h3>
            <label className="grid gap-1 text-sm">
              Código de periodo
              <Input name="code" aria-label="Código de periodo" required />
            </label>
            <label className="grid gap-1 text-sm">
              Nombre de periodo
              <Input name="name" aria-label="Nombre de periodo" required />
            </label>
            <label className="grid gap-1 text-sm">
              Inicio de periodo
              <Input type="date" name="start" aria-label="Inicio de periodo" required />
            </label>
            <label className="grid gap-1 text-sm">
              Fin de periodo
              <Input type="date" name="end" aria-label="Fin de periodo" required />
            </label>
            <Button disabled={busy}>Crear periodo</Button>
          </form>
          <form className="space-y-2" onSubmit={(e) => void submit(e, false)}>
            <h3 className="font-medium">Nueva aula</h3>
            <label className="grid gap-1 text-sm">
              Código de aula
              <Input name="code" aria-label="Código de aula" required />
            </label>
            <label className="grid gap-1 text-sm">
              Nombre de aula
              <Input name="name" aria-label="Nombre de aula" required />
            </label>
            <Button disabled={busy}>Crear aula</Button>
          </form>
        </div>
      </details>
      {error && <p role="alert">{error}</p>}
    </Card>
  );
}
