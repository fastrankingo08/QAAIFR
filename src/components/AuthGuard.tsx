import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";

interface AuthGuardProps {
    children: ReactNode;
}

/**
 * AuthGuard Component
 * Extremely strict route protection.
 * Ensures that guests (random people) are ALWAYS sent to login.
 */
const AuthGuard = ({ children }: AuthGuardProps) => {
    const location = useLocation();

    // 1. Get tokens from localStorage
    const accessToken = localStorage.getItem("access_token");
    const authToken = localStorage.getItem("auth_token");

    // 2. Clean and Validate
    const rawToken = (accessToken || authToken || "").trim();

    // A guest (not logged in) will have an empty or invalid token
    // We check for length and common "null" placeholders
    const isActuallyAuthenticated =
        rawToken !== "" &&
        rawToken !== "null" &&
        rawToken !== "undefined" &&
        !rawToken.includes("[object") &&
        rawToken.length > 20; // Real Bearer/JWT tokens are significantly longer

    // 3. Redirection Logic
    if (!isActuallyAuthenticated) {
        console.log("AuthGuard: Redirecting unauthenticated user to /login");
        // We use window.location.hash as a backup for HashRouter stability on some browsers
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    return <>{children}</>;
};

export default AuthGuard;
