import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useGetDashboardQuery } from "../store/apiSlice";

interface AdminGuardProps {
  children: ReactNode;
}

/**
 * AdminGuard - Restricts access to admin users only.
 * Used for Add Process and Edit Process routes.
 * Non-admins are redirected to /allprocesses.
 */
const AdminGuard = ({ children }: AdminGuardProps) => {
  const location = useLocation();
  const { data, isLoading, isError } = useGetDashboardQuery(undefined, {
    refetchOnMountOrArgChange: false,
  });
  const role = data?.user?.role ?? "";
  const isAdmin = role?.toLowerCase() === "admin";

  if (isLoading || isError) {
    if (isLoading) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] dark:bg-gray-950">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-2 border-[#2C71F6] border-t-transparent" />
        </div>
      );
    }
    return <Navigate to="/allprocesses" state={{ from: location }} replace />;
  }

  if (!isAdmin) {
    return <Navigate to="/allprocesses" state={{ from: location }} replace />;
  }

  return <>{children}</>;
};

export default AdminGuard;
