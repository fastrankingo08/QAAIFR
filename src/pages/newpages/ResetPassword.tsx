import { FormEvent, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { loginbg } from "../../assets/assets";
import { resetPassword } from "../../api";

const ResetPassword = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const email = (location.state?.email as string) || "";
  const resetToken = (location.state?.code as string) || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleContinue = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!resetToken.trim()) {
      setError("Reset token is missing. Please request password reset again.");
      return;
    }
    if (!password || !confirmPassword) {
      setError("Please fill in all fields");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setLoading(true);
    try {
      const response = await resetPassword(resetToken.trim(), password, confirmPassword);
      const data = await response.json();
      if (!response.ok) {
        const detail = Array.isArray(data?.detail)
          ? data.detail
              .map((item: { msg?: string }) => item?.msg)
              .filter(Boolean)
              .join(", ")
          : typeof data?.detail === "string"
          ? data.detail
          : data?.detail?.message || "Unable to reset password.";
        setError(detail);
        return;
      }

      sessionStorage.setItem(
        "auth_notice",
        data?.message || "Password updated successfully. Please sign in."
      );
      navigate("/login", { replace: true, state: { email } });
    } catch (err) {
      console.error("Reset password error:", err);
      setError("Server error. Please try again later.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen w-full flex items-center justify-center px-4 py-6 bg-[#F7F9FC] bg-cover bg-no-repeat"
      style={{ backgroundImage: `url(${loginbg})` }}
    >
      <div className="w-full max-w-[450px] rounded-[12px] bg-[#fff] px-[32px] py-[48px]">
        <div className="flex items-center justify-center gap-2">
          <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
            <path d="M0 14C0 6.26801 6.26801 0 14 0H26C33.732 0 40 6.26801 40 14V26C40 33.732 33.732 40 26 40H14C6.26801 40 0 33.732 0 26V14Z" fill="#2C71F6" />
            <path d="M28.3332 20.0003H26.2665C25.9023 19.9995 25.5479 20.1181 25.2574 20.3378C24.967 20.5575 24.7565 20.8663 24.6582 21.217L22.6998 28.1837C22.6872 28.2269 22.6609 28.2649 22.6248 28.292C22.5888 28.319 22.5449 28.3337 22.4998 28.3337C22.4548 28.3337 22.4109 28.319 22.3748 28.292C22.3388 28.2649 22.3125 28.2269 22.2998 28.1837L17.6998 11.817C17.6872 11.7737 17.6609 11.7357 17.6248 11.7087C17.5888 11.6816 17.5449 11.667 17.4998 11.667C17.4548 11.667 17.4109 11.6816 17.3748 11.7087C17.3388 11.7357 17.3125 11.7737 17.2998 11.817L15.3415 18.7837C15.2436 19.133 15.0343 19.4408 14.7456 19.6603C14.4568 19.8799 14.1043 19.9993 13.7415 20.0003H11.6665" stroke="white" strokeWidth="1.66667" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div className="leading-tight">
            <div className="text-[#202020] text-[16px] font-semibold">QC Dashboard</div>
            <div className="text-[#89898A] mt-1 text-[13px]">AI Powered</div>
          </div>
        </div>

        <div className="mt-[24px] text-center">
          <h1 className="text-[#202020] text-[28px] leading-none font-semibold">Reset Your Password</h1>
        </div>

        <form onSubmit={handleContinue} className="mt-[24px]">
          <label className="block text-[14px] text-[#202020]">New Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter New Password"
            className="w-full mt-1.5 h-10 rounded-[8px] border border-[#E2E8F0] bg-[#fff] px-3 text-[13px] text-[#202020] placeholder:text-[#89898A] focus:outline-none focus:border-[#2C71F6] focus:shadow-[0_0_4px_0_rgba(44,113,246,0.2)]"
          />

          <label className="block mt-4 text-[14px] text-[#202020]">Confirm Password</label>
          <div className="relative mt-1.5">
            <input
              type={showConfirm ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm New Password"
              className="w-full h-10 rounded-[8px] border border-[#E2E8F0] bg-[#fff] px-3 pr-10 text-[13px] text-[#202020] placeholder:text-[#89898A] focus:outline-none focus:border-[#2C71F6] focus:shadow-[0_0_4px_0_rgba(44,113,246,0.2)]"
            />
            <button
              type="button"
              onClick={() => setShowConfirm((prev) => !prev)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#A1A1AA] hover:text-[#6B7280]"
              aria-label={showConfirm ? "Hide password" : "Show password"}
            >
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
            </button>
          </div>

          <div className="mt-2 min-h-[18px] text-[13px] text-[#FF3B3B]">{error}</div>
          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 h-[42px] rounded-[6px] bg-[#2C71F6] text-white text-[16px] font-semibold hover:bg-[#4458D6] transition disabled:opacity-60"
          >
            {loading ? "Updating..." : "Continue"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default ResetPassword;
