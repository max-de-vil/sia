import { useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { refreshAssignments } from "@/services/assignmentService";
// Poll only while a scheduling surface is mounted/visible; no realtime schema changes.
export function useScheduleSync() {
  const { user } = useAuth();
  useEffect(() => {
    if (!user) return;
    let running = false;
    let alive = true;
    async function refresh() {
      if (document.visibilityState !== "visible" || running || !alive || !user) return;
      running = true;
      try {
        await refreshAssignments(user.role, user.code);
      } catch {
        /* Page's manual refresh exposes errors; polling retains the last confirmed data. */
      } finally {
        running = false;
      }
    }
    const timer = window.setInterval(() => void refresh(), 30000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [user]);
}
