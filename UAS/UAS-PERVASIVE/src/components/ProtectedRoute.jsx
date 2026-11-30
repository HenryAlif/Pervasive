import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

// Requires a signed-in user. With `permission`, a signed-in user who lacks it is sent to the
// dashboard. The server enforces the same rule; this only keeps the page from opening at all.
// Waits until the stored session has been confirmed, so a reload does not look permission-less.
export default function ProtectedRoute({ permission, children }) {
  const { user, can, ready } = useAuth();
  if (!ready) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (permission && !can(permission)) return <Navigate to="/dashboard" replace />;
  return children;
}
