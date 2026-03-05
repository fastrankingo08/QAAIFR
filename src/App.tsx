// src/App.tsx
import type { ReactNode } from "react";
import { lazy, Suspense } from "react";
import { createBrowserRouter, RouterProvider, Navigate } from "react-router-dom";
import { ThemeProvider } from "./context/ThemeContext";
import AuthGuard from "./components/AuthGuard";

// Eager load critical path (login, auth)
import Login from "./pages/newpages/Login";
import ForgotPassword from "./pages/newpages/ForgotPassword";
import VerifyResetCode from "./pages/newpages/VerifyResetCode";
import ResetPassword from "./pages/newpages/ResetPassword";

// Lazy load app pages for faster initial load
const Registration = lazy(() => import("./pages/newpages/Registration"));
const Dashboard = lazy(() => import("./pages/newpages/Dashboard"));
const Allprocesses = lazy(() => import("./pages/newpages/Allprocesses"));
const RegisterProcess = lazy(() => import("./pages/newpages/RegisterProcess"));
const Allprocesscumulativdashboard = lazy(() => import("./pages/newpages/Allprocesscumulativdashboard"));
const Singleprocesscumulativedashboard = lazy(() => import("./pages/newpages/Singleprocesscumulativedashboard"));
const Singlephonecumulativedashboard = lazy(() => import("./pages/newpages/Singlephonecumulativedashboard"));
const Fileupload = lazy(() => import("./pages/newpages/Fileupload"));
const Internalbatchscreen = lazy(() => import("./pages/newpages/Internalbatchscreen"));
const Batches = lazy(() => import("./pages/newpages/Batches"));
const SingleFileResult = lazy(() => import("./pages/newpages/Single_file_result"));
const NotFound = lazy(() => import("./pages/newpages/NotFound"));
const QaJobs = lazy(() => import("./pages/newpages/QaJobs"));

const PageLoader = () => (
  <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] dark:bg-gray-950">
    <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#2C71F6] border-t-transparent" />
  </div>
);

const LazyRoute = ({ children }: { children: ReactNode }) => (
  <Suspense fallback={<PageLoader />}>{children}</Suspense>
);

const NotFoundOrLogin = () => {
  const accent = localStorage.getItem("access_token");
  const auth = localStorage.getItem("auth_token");
  const rawToken = (accent || auth || "").trim();
  const isAuthed =
    rawToken !== "" &&
    rawToken !== "null" &&
    rawToken !== "undefined" &&
    !rawToken.includes("[object") &&
    rawToken.length > 20;
  return isAuthed ? <LazyRoute><NotFound /></LazyRoute> : <Navigate to="/login" replace />;
};

const router = createBrowserRouter([
  { index: true, element: <Login /> },
  { path: "/signin", element: <Login /> },
  { path: "/login", element: <Login /> },
  { path: "/registration", element: <LazyRoute><Registration /></LazyRoute> },
  { path: "/forgot-password", element: <ForgotPassword /> },
  { path: "/verify-reset-code", element: <VerifyResetCode /> },
  { path: "/reset-password", element: <ResetPassword /> },
  { path: "/dashboard", element: <AuthGuard><LazyRoute><Dashboard /></LazyRoute></AuthGuard> },
  { path: "/maindashboard", element: <AuthGuard><LazyRoute><Dashboard /></LazyRoute></AuthGuard> },
  { path: "/processdashboard", element: <AuthGuard><LazyRoute><Dashboard /></LazyRoute></AuthGuard> },
  { path: "/prodash", element: <AuthGuard><LazyRoute><Dashboard /></LazyRoute></AuthGuard> },
  { path: "/upload", element: <AuthGuard><LazyRoute><Fileupload /></LazyRoute></AuthGuard> },
  { path: "/fileupload", element: <AuthGuard><LazyRoute><Fileupload /></LazyRoute></AuthGuard> },
  { path: "/batchlist", element: <AuthGuard><LazyRoute><Batches /></LazyRoute></AuthGuard> },
  { path: "/batches", element: <AuthGuard><LazyRoute><Batches /></LazyRoute></AuthGuard> },
  { path: "/batches/:batchUuid", element: <AuthGuard><LazyRoute><Internalbatchscreen /></LazyRoute></AuthGuard> },
  { path: "/internalbatchscreen", element: <AuthGuard><LazyRoute><Batches /></LazyRoute></AuthGuard> },
  { path: "/internalbatchscreen/:batchUuid", element: <AuthGuard><LazyRoute><Internalbatchscreen /></LazyRoute></AuthGuard> },
  { path: "/singlebatchview/:batchUuid", element: <AuthGuard><LazyRoute><Internalbatchscreen /></LazyRoute></AuthGuard> },
  { path: "/single-file-result/:fileUuid", element: <AuthGuard><LazyRoute><SingleFileResult /></LazyRoute></AuthGuard> },
  { path: "/single_file_result/:fileUuid", element: <AuthGuard><LazyRoute><SingleFileResult /></LazyRoute></AuthGuard> },
  { path: "/allprocesses", element: <AuthGuard><LazyRoute><Allprocesses /></LazyRoute></AuthGuard> },
  { path: "/allprocesscumulativdashboard", element: <AuthGuard><LazyRoute><Allprocesscumulativdashboard /></LazyRoute></AuthGuard> },
  { path: "/allprocesscumulativedashboard", element: <AuthGuard><LazyRoute><Allprocesscumulativdashboard /></LazyRoute></AuthGuard> },
  { path: "/singleprocesscumulativedashboard", element: <AuthGuard><LazyRoute><Singleprocesscumulativedashboard /></LazyRoute></AuthGuard> },
  { path: "/singleprocesscumulativdashboard", element: <AuthGuard><LazyRoute><Singleprocesscumulativedashboard /></LazyRoute></AuthGuard> },
  { path: "/singlephonecumulativedashboard", element: <AuthGuard><LazyRoute><Singlephonecumulativedashboard /></LazyRoute></AuthGuard> },
  { path: "/singlephonecumulativdashboard", element: <AuthGuard><LazyRoute><Singlephonecumulativedashboard /></LazyRoute></AuthGuard> },
  { path: "/addprocess", element: <AuthGuard><LazyRoute><RegisterProcess /></LazyRoute></AuthGuard> },
  { path: "/register-process", element: <AuthGuard><LazyRoute><RegisterProcess /></LazyRoute></AuthGuard> },
  { path: "/editprocess/:processId", element: <AuthGuard><LazyRoute><RegisterProcess /></LazyRoute></AuthGuard> },
  { path: "/qa-jobs", element: <AuthGuard><LazyRoute><QaJobs /></LazyRoute></AuthGuard> },
  { path: "*", element: <LazyRoute><NotFoundOrLogin /></LazyRoute> },
]);

function App() {
  return (
    <ThemeProvider>
      <RouterProvider router={router} />
    </ThemeProvider>
  );
}

export default App;
