// src/App.tsx
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ThemeProvider } from "./context/ThemeContext";
import Login from "./pages/newpages/Login";
import Registration from "./pages/newpages/Registration";
import Dashboard from "./pages/newpages/Dashboard";
import Allprocesses from "./pages/newpages/Allprocesses";
import RegisterProcess from "./pages/newpages/RegisterProcess";
import Allprocesscumulativdashboard from "./pages/newpages/Allprocesscumulativdashboard";
import Singleprocesscumulativedashboard from "./pages/newpages/Singleprocesscumulativedashboard";
import Singlephonecumulativedashboard from "./pages/newpages/Singlephonecumulativedashboard";
import ForgotPassword from "./pages/newpages/ForgotPassword";
import VerifyResetCode from "./pages/newpages/VerifyResetCode";
import ResetPassword from "./pages/newpages/ResetPassword";
import Fileupload from "./pages/newpages/Fileupload";
import Internalbatchscreen from "./pages/newpages/Internalbatchscreen";
import Batches from "./pages/newpages/Batches";
import SingleFileResult from "./pages/newpages/Single_file_result";
import NotFound from "./pages/newpages/NotFound";
import QaJobs from "./pages/newpages/QaJobs";
import AuthGuard from "./components/AuthGuard";
import AdminGuard from "./components/AdminGuard";

function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Routes */}
          <Route index element={<Login />} />
          <Route path="/signin" element={<Login />} />
          <Route path="/login" element={<Login />} />
          <Route path="/registration" element={<Registration />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/verify-reset-code" element={<VerifyResetCode />} />
          <Route path="/reset-password" element={<ResetPassword />} />

          {/* Protected Routes */}
          <Route path="/dashboard" element={<AuthGuard><Dashboard /></AuthGuard>} />
          <Route path="/maindashboard" element={<AuthGuard><Dashboard /></AuthGuard>} />
          <Route path="/processdashboard" element={<AuthGuard><Dashboard /></AuthGuard>} />
          <Route path="/prodash" element={<AuthGuard><Dashboard /></AuthGuard>} />
          <Route path="/upload" element={<AuthGuard><Fileupload /></AuthGuard>} />
          <Route path="/fileupload" element={<AuthGuard><Fileupload /></AuthGuard>} />
          <Route path="/batchlist" element={<AuthGuard><Batches /></AuthGuard>} />
          <Route path="/batches" element={<AuthGuard><Batches /></AuthGuard>} />
          <Route path="/batches/:batchUuid" element={<AuthGuard><Internalbatchscreen /></AuthGuard>} />
          <Route path="/internalbatchscreen" element={<AuthGuard><Batches /></AuthGuard>} />
          <Route path="/internalbatchscreen/:batchUuid" element={<AuthGuard><Internalbatchscreen /></AuthGuard>} />
          <Route path="/singlebatchview/:batchUuid" element={<AuthGuard><Internalbatchscreen /></AuthGuard>} />
          <Route path="/single-file-result/:fileUuid" element={<AuthGuard><SingleFileResult /></AuthGuard>} />
          <Route path="/single_file_result/:fileUuid" element={<AuthGuard><SingleFileResult /></AuthGuard>} />
          <Route path="/allprocesses" element={<AuthGuard><Allprocesses /></AuthGuard>} />
          <Route path="/allprocesscumulativdashboard" element={<AuthGuard><Allprocesscumulativdashboard /></AuthGuard>} />
          <Route path="/allprocesscumulativedashboard" element={<AuthGuard><Allprocesscumulativdashboard /></AuthGuard>} />
          <Route path="/singleprocesscumulativedashboard" element={<AuthGuard><Singleprocesscumulativedashboard /></AuthGuard>} />
          <Route path="/singleprocesscumulativdashboard" element={<AuthGuard><Singleprocesscumulativedashboard /></AuthGuard>} />
          <Route path="/singlephonecumulativedashboard" element={<AuthGuard><Singlephonecumulativedashboard /></AuthGuard>} />
          <Route path="/singlephonecumulativdashboard" element={<AuthGuard><Singlephonecumulativedashboard /></AuthGuard>} />
          <Route path="/addprocess" element={<AuthGuard><AdminGuard><RegisterProcess /></AdminGuard></AuthGuard>} />
          <Route path="/addprocess/:processId" element={<AuthGuard><AdminGuard><RegisterProcess /></AdminGuard></AuthGuard>} />
          <Route path="/qa-jobs" element={<AuthGuard><QaJobs /></AuthGuard>} />

          {/* 404 Route */}
          <Route
            path="*"
            element={
              (() => {
                const accent = localStorage.getItem("access_token");
                const auth = localStorage.getItem("auth_token");
                const rawToken = (accent || auth || "").trim();
                const isAuthed =
                  rawToken !== "" &&
                  rawToken !== "null" &&
                  rawToken !== "undefined" &&
                  !rawToken.includes("[object") &&
                  rawToken.length > 20;
                return isAuthed ? <NotFound /> : <Navigate to="/login" replace />;
              })()
            }
          />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
