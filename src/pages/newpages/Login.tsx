import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { loginbg } from "../../assets/assets";
import { login, resolveAuthFromResponse } from "../../api";

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [showInvalidCredentialOutline, setShowInvalidCredentialOutline] = useState(false);
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const submittingRef = React.useRef(false);

  React.useEffect(() => {
    const notice = sessionStorage.getItem("auth_notice");
    if (notice) {
      setSuccess(notice);
      sessionStorage.removeItem("auth_notice");
    }
  }, []);

  React.useEffect(() => {
    const routeState = location.state as { email?: string } | null;
    const stateEmail = routeState?.email || "";
    if (stateEmail) setEmail(stateEmail);
  }, [location.state]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || loading) return;
    submittingRef.current = true;

    setError("");
    setShowInvalidCredentialOutline(false);
    setSuccess("");

    if (!email || !password) {
      setError("Please fill in all fields");
      submittingRef.current = false;
      return;
    }

    setLoading(true);

    try {
      const response = await login(email, password);
      const data = (await response.json()) as Record<string, unknown>;

      if (!response.ok) {
        if (response.status === 401) {
          setError("Wrong Password or ID");
          setShowInvalidCredentialOutline(true);
        } else {
          setError(data?.detail || "Login failed. Please try again.");
        }
        return;
      }

      const { token, tokenType, refreshToken } = resolveAuthFromResponse(data as Record<string, unknown>);
      if (!token || typeof token !== "string") {
        setError("Login succeeded but token not found in response.");
        return;
      }

      localStorage.setItem("access_token", token);
      localStorage.setItem("auth_token", token);
      localStorage.setItem("token_type", tokenType);
      if (refreshToken && typeof refreshToken === "string") {
        localStorage.setItem("refresh_token", refreshToken);
      } else {
        localStorage.removeItem("refresh_token");
      }

      localStorage.setItem("user_email", email);

      const from = (location.state as any)?.from || "/dashboard";

      setSuccess("Sign in successful! Redirecting...");
      setTimeout(() => {
        navigate(from, { replace: true });
      }, 1200);
    } catch (err) {
      console.error("Login error:", err);
      setError("Server error. Please try again later.");
    } finally {
      setLoading(false);
      submittingRef.current = false;
    }
  };

  return (
    <div
      className="min-h-screen w-full flex items-center justify-center px-4 py-6 bg-[#F7F9FC] bg-cover bg-no-repeat"
      style={{ backgroundImage: `url(${loginbg})` }}
    >
      <div className="w-full max-w-[450px] rounded-[12px] bg-[#fff] px-[32px] py-[48px]">
        <div className="flex items-center justify-center gap-2">
          <div >

            <svg width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M0 14C0 6.26801 6.26801 0 14 0H26C33.732 0 40 6.26801 40 14V26C40 33.732 33.732 40 26 40H14C6.26801 40 0 33.732 0 26V14Z" fill="#2C71F6" />
              <path d="M28.3332 20.0003H26.2665C25.9023 19.9995 25.5479 20.1181 25.2574 20.3378C24.967 20.5575 24.7565 20.8663 24.6582 21.217L22.6998 28.1837C22.6872 28.2269 22.6609 28.2649 22.6248 28.292C22.5888 28.319 22.5449 28.3337 22.4998 28.3337C22.4548 28.3337 22.4109 28.319 22.3748 28.292C22.3388 28.2649 22.3125 28.2269 22.2998 28.1837L17.6998 11.817C17.6872 11.7737 17.6609 11.7357 17.6248 11.7087C17.5888 11.6816 17.5449 11.667 17.4998 11.667C17.4548 11.667 17.4109 11.6816 17.3748 11.7087C17.3388 11.7357 17.3125 11.7737 17.2998 11.817L15.3415 18.7837C15.2436 19.133 15.0343 19.4408 14.7456 19.6603C14.4568 19.8799 14.1043 19.9993 13.7415 20.0003H11.6665" stroke="white" stroke-width="1.66667" stroke-linecap="round" stroke-linejoin="round" />
            </svg>

          </div>
          <div className="leading-tight">
            <div className="text-[#202020] text-[16px] font-semibold">QC Dashboard</div>
            <div className="text-[#89898A] mt-1 text-[13px]">AI Powered</div>
          </div>
        </div>

        <div className="mt-[24px] text-center">
          <h1 className="text-[#202020] text-[32px] leading-none font-semibold">Log in</h1>
          <p className="mt-2 text-[#202020] text-[16px] ">Enter Your Account Details</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-[32px]">
          <label className="block text-[14px] text-[#202020]">
            Email Address
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="xyz.email@address.com"
            className="w-full mt-1.5 h-10 rounded-[8px] border border-[#E2E8F0] bg-[#fff] px-3 py-4 text-[13px] text-[#202020] placeholder:text-[#89898A] transition focus:outline-none focus:ring-0 focus:bg-white focus:border-[#2C71F6] focus:shadow-[0_0_4px_0_rgba(44,113,246,0.2)]"
          />

          <label className="block mt-4 text-[16px] font-medium text-[#2F2F2F]">
            Password<span className="text-[#D7263D]">*</span>
          </label>
          <div className="relative mt-1.5">
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`w-full h-10 rounded-[8px] border bg-[#fff] px-3 pr-10 py-4 text-[13px] text-[#202020] placeholder:text-[#89898A] transition focus:outline-none focus:ring-0 focus:bg-white focus:border-[#2C71F6] focus:shadow-[0_0_4px_0_rgba(44,113,246,0.2)] ${showInvalidCredentialOutline ? "border-[#FF3B3B]" : "border-[#E2E8F0]"
                }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#A1A1AA] hover:text-[#6B7280]"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <path d="M3 3L21 21" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  <path d="M10.58 10.58A2 2 0 0012 14a2 2 0 001.42-.58" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  <path d="M9.88 5.09A9.76 9.76 0 0112 4c5.52 0 10 8 10 8a17.23 17.23 0 01-3.23 4.16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  <path d="M6.61 6.61A17.27 17.27 0 002 12s4.48 8 10 8a9.76 9.76 0 005.09-1.48" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              ) : (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
                </svg>
              )}
            </button>
          </div>

          <div className="mt-2 flex items-center justify-between min-h-[18px]">
            <span
              className={`text-[13px] ${error ? "text-[#FF3B3B]" : success ? "text-[#059669]" : "text-transparent"
                }`}
            >
              {error || success || "placeholder"}
            </span>
            <button
              type="button"
              onClick={() => navigate("/forgot-password", { state: { email } })}
              className="text-[13px] text-[#2C71F6] hover:underline"
            >
              Forgot Password
            </button>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-4 h-[42px] rounded-[6px] bg-[#2C71F6] text-white text-[16px] font-semibold hover:bg-[#4458D6] transition disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Get started"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Login;
