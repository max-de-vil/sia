import { Navigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";

export default function Index() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-muted border-t-primary" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" />;
  if (user.role === "alumno") return <Navigate to="/alumno" />;
  if (user.role === "profesor") return <Navigate to="/profesor" />;
  if (user.role === "control") return <Navigate to="/control" />;
  return <Navigate to="/admin" />;
}
