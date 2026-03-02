import { useNavigate } from "react-router-dom";
import { LogIn, ArrowLeft, Ghost } from "lucide-react";

/**
 * NotFound Component
 * A premium, modern 404 page with high-end aesthetics, 
 * glassmorphism, and smooth animations.
 */
const NotFound = () => {
    const navigate = useNavigate();

    return (
        <div className="min-h-screen w-full flex items-center justify-center bg-[#F7F9FC] overflow-hidden relative">
            {/* Background Decorative Elements */}
            <div className="absolute top-[-10%] left-[-5%] w-[40%] h-[40%] bg-blue-100 rounded-full blur-[120px] opacity-60 animate-pulse" />
            <div className="absolute bottom-[-10%] right-[-5%] w-[40%] h-[40%] bg-purple-100 rounded-full blur-[120px] opacity-60 animate-pulse" />

            <div className="max-w-2xl w-full px-6 relative z-10">
                <div className="bg-white/70 backdrop-blur-xl p-12 rounded-[32px] shadow-[0_20px_50px_rgba(0,0,0,0.05)] border border-white/50 text-center">
                    <div className="flex justify-center mb-8">
                        <div className="relative">
                            <div className="absolute inset-0 bg-blue-400 blur-2xl opacity-20 animate-pulse" />
                            <div className="bg-white p-8 rounded-[24px] shadow-[0_10px_30px_rgba(0,0,0,0.04)] relative">
                                <Ghost size={80} className="text-[#2C71F6] animate-bounce" />
                            </div>
                        </div>
                    </div>

                    <div className="space-y-4 mb-10">
                        <h1 className="text-[120px] font-black text-transparent bg-clip-text bg-gradient-to-r from-[#2C71F6] via-[#6366F1] to-[#A855F7] leading-none tracking-tight">
                            404
                        </h1>
                        <h2 className="text-[32px] font-bold text-[#1E293B] tracking-tight">
                            Lost in Space?
                        </h2>
                        <p className="text-[#64748B] text-[18px] max-w-md mx-auto leading-relaxed">
                            The page you are looking for seems to have vanished into the digital void.
                            Don't worry, we can help you find your way back.
                        </p>
                    </div>

                    <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
                        <button
                            onClick={() => navigate(-1)}
                            className="group w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 h-[54px] rounded-[14px] border-2 border-[#E2E8F0] bg-white text-[#475569] font-bold hover:bg-gray-50 hover:border-[#CBD5E1] transition-all duration-300 active:scale-95"
                        >
                            <ArrowLeft size={20} className="group-hover:-translate-x-1 transition-transform" />
                            Go Back
                        </button>

                        <button
                            onClick={() => navigate("/login")}
                            className="group w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 h-[54px] rounded-[14px] bg-[#2C71F6] text-white font-bold hover:bg-[#1E5AD1] hover:shadow-[0_10px_25px_rgba(44,113,246,0.4)] transition-all duration-300 active:scale-95 shadow-lg shadow-blue-500/20"
                        >
                            <LogIn size={20} className="group-hover:translate-x-1 transition-transform" />
                            Return to Login
                        </button>
                    </div>

                    <div className="mt-16 pt-8 border-t border-gray-100 flex items-center justify-center gap-4 text-[#94A3B8] text-[14px]">
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                        QC Dashboard • AI Powered Quality Control
                        <span className="w-1.5 h-1.5 rounded-full bg-purple-400" />
                    </div>
                </div>
            </div>
        </div>
    );
};

export default NotFound;
