import { useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { refreshAssignments } from "@/services/assignmentService";

// La pantalla conserva su estado al volver a la pestaña. No se hace bootstrap
// automático por focus/visibilitychange: ese refresco reemplazaba todo el store
// y provocaba saltos visuales y pérdida del estado del editor.
export function useScheduleSync() {
  const { user } = useAuth();
  useEffect(() => {
    if (!user) return;
    let alive = true;
    const timer = window.setInterval(() => {
      if (!alive || document.visibilityState !== "visible") return;
      // Refrescar en segundo plano solo si la pestaña ya está visible y sin
      // reinicializar el componente ni disparar un bootstrap al recuperar foco.
      void refreshAssignments(user.role, user.code).catch(() => undefined);
    }, 120000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [user]);
}
