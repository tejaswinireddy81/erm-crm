import { Navigate } from "react-router-dom";
import { getUser } from "../api";

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const user = getUser();
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}
