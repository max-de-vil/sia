import { useAuth } from "@/context/AuthContext";

// No se vuelve a descargar ni reemplazar el store al recuperar foco o cambiar
// de pestaña. Los datos se actualizan después de guardar acciones o mediante
// los controles explícitos de actualización de cada pantalla.
export function useScheduleSync() {
  void useAuth();
}
