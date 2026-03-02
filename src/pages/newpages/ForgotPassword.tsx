import { FormEvent, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { loginbg } from "../../assets/assets";
import { forgotPassword } from "../../api";

const ForgotPassword = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState((location.state?.email as string) || "");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleContinue = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!email.trim()) {
      setError("Email is required");
      return;
    }

    setLoading(true);
    try {
      const response = await forgotPassword(email.trim());
      const data = await response.json();
      if (!response.ok) {
        const detail = Array.isArray(data?.detail)
          ? data.detail
              .map((item: { msg?: string }) => item?.msg)
              .filter(Boolean)
              .join(", ")
          : typeof data?.detail === "string"
          ? data.detail
          : data?.detail?.message || "Unable to send reset email.";
        setError(detail);
        return;
      }

      navigate("/verify-reset-code", {
        state: {
          email: email.trim(),
          apiMessage: data?.message || "Reset instructions sent to your email.",
          expiresIn: data?.reset_token_expires_in || 0,
        },
      });
    } catch (err) {
      console.error("Forgot password error:", err);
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
          <h1 className="text-[#202020] text-[28px] leading-none font-semibold">Forgot Password</h1>
          <p className="mt-2 text-[#202020] text-[13px]">
            We will send you a link to the email address you signed with.
          </p>
        </div>

        <form onSubmit={handleContinue} className="mt-[24px]">
          <label className="block text-[14px] text-[#202020]">Email Address</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="email@example.com"
            className="w-full mt-1.5 h-10 rounded-[8px] border border-[#E2E8F0] bg-[#fff] px-3 text-[13px] text-[#202020] placeholder:text-[#89898A] focus:outline-none focus:border-[#2C71F6] focus:shadow-[0_0_4px_0_rgba(44,113,246,0.2)]"
          />
          <div className="mt-2 min-h-[18px] text-[13px] text-[#FF3B3B]">{error}</div>
          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 h-[42px] rounded-[6px] bg-[#2C71F6] text-white text-[16px] font-semibold hover:bg-[#4458D6] transition disabled:opacity-60"
          >
            {loading ? "Sending..." : "Continue"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default ForgotPassword;
