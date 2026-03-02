import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useGetProcessesFromDashboardQuery } from "../../store/apiSlice";

type ProcessItem = {
  id: number;
  name: string;
};

const Addprocess = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [agentId, setAgentId] = useState("");
  const [selectedProcess, setSelectedProcess] = useState("");
  const [processOptions, setProcessOptions] = useState<string[]>([]);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [showAgentDropdown, setShowAgentDropdown] = useState(false);
  const [showProcessDropdown, setShowProcessDropdown] = useState(false);
  const [error, setError] = useState("");

  const { data: processList = [] } = useGetProcessesFromDashboardQuery();

  useEffect(() => {
    const names = (processList as ProcessItem[]).map((p) => p.name).filter(Boolean);
    if (names.length > 0) {
      setProcessOptions(names);
      setSelectedProcess((prev) => (names.includes(prev) ? prev : names[0]));
    }
  }, [processList]);

  const filteredAgents = useMemo(() => [], []);

  const initials = useMemo(() => {
    if (avatarUrl) return "";
    const parts = agentId.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return "PP";
  }, [agentId, avatarUrl]);

  const onPickAvatar = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setAvatarUrl(URL.createObjectURL(file));
  };

  const validateAgent = (value: string) => /^[A-Za-z][A-Za-z\s]*-\d{2}\s\d{4}$/.test(value.trim());

  const onCreate = () => {
    if (!validateAgent(agentId)) {
      setError('Current identity not in the system. Please set Agent Id like "Shaun-01 0262".');
      return;
    }
    if (!selectedProcess) {
      setError("Please select process name.");
      return;
    }
    setError("");
    navigate("/allprocesses");
  };

  return (
    <div className="relative min-h-screen bg-[#F7F9FC] overflow-hidden">
      <div className="absolute -top-6 -left-6 h-16 w-16 rounded-[18px] bg-[#FF8D8D] rotate-12" />
      <div className="absolute -top-4 right-24 h-14 w-14 rounded-[12px] bg-[#F5B07E] rotate-[-16deg]" />
      <div className="absolute top-1/2 -left-6 h-14 w-14 rounded-[16px] bg-[#6FD89E] rotate-12 -translate-y-1/2" />
      <div className="absolute top-1/2 -right-6 h-14 w-14 rounded-[16px] bg-[#12C4A0] rotate-45 -translate-y-1/2" />
      <div className="absolute -bottom-6 left-2 h-16 w-16 rounded-[18px] bg-[#4A66F6] rotate-[28deg]" />
      <div className="absolute -bottom-6 right-6 h-16 w-16 rounded-[18px] bg-[#E7CB7A] rotate-[32deg]" />

      <div className="relative z-10 min-h-screen flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-[887px] rounded-xl bg-white border border-[#EAECF0] px-4 sm:px-6 py-5 shadow-[0_8px_22px_rgba(16,24,40,0.08)] flex flex-col gap-4">
          <button
            onClick={() => navigate(-1)}
            className="text-[13px] text-[#344054] inline-flex items-center gap-1 w-fit"
          >
            <span>&larr;</span>
            <span>Back</span>
          </button>

          <h1 className="text-[34px] sm:text-[44px] leading-[42px] sm:leading-[54px] font-semibold text-[#202020] text-center">
            Creating Process Page
          </h1>

          <div className="grid grid-cols-1 md:grid-cols-[200px_318px] justify-center gap-6 md:gap-8">
            <div className="flex flex-col items-center">
              <div className="h-[116px] w-[116px] rounded-full bg-[#D5DFFA] overflow-hidden flex items-center justify-center">
                {avatarUrl ? (
                  <img src={avatarUrl} alt="agent avatar" className="h-full w-full object-cover" />
                ) : (
                  <span className="text-[#1D2129] text-[48px] leading-none">{initials}</span>
                )}
              </div>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 h-[36px] px-5 text-[12px] leading-[16px] text-[#202020] border border-[#D0D5DD] rounded-[10px] hover:bg-gray-50"
              >
                Add Icon/Logo
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={onPickAvatar}
              />
            </div>

            <div className="w-full md:w-[318px] max-w-full flex flex-col gap-4">
              <div>
                <label className="block text-[12px] leading-[16px] text-[#202020] mb-1">
                  Agent Name with ID <span className="text-[#F04438]">*</span>
                </label>
                <div className="relative">
                  <input
                    value={agentId}
                    onChange={(event) => {
                      setAgentId(event.target.value);
                      setShowAgentDropdown(true);
                      setError("");
                    }}
                    onFocus={() => setShowAgentDropdown(true)}
                    placeholder="David - Q1 2026"
                    className={`w-full h-[44px] rounded-[10px] border px-4 text-[14px] leading-[20px] text-[#101828] placeholder:text-[#B7BECA] focus:outline-none ${error ? "border-red-400 bg-red-50/30" : "border-[#9AB6FF]"
                      }`}
                  />
                  {showAgentDropdown && filteredAgents.length > 0 && (
                    <div className="absolute top-[50px] left-0 right-0 z-20 bg-white border border-[#E4E7EC] rounded-[10px] shadow-md max-h-[220px] overflow-y-auto">
                      {filteredAgents.map((agent) => (
                        <button
                          key={agent}
                          onClick={() => {
                            setAgentId(agent);
                            setShowAgentDropdown(false);
                            setError("");
                          }}
                          className="w-full text-left text-[12px] leading-[16px] px-3 py-2 hover:bg-[#F8FAFF]"
                        >
                          {agent}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {error && <p className="mt-1 text-[11px] leading-[16px] text-[#F04438]">{error}</p>}
              </div>

              <div>
                <label className="block text-[12px] leading-[16px] text-[#202020] mb-1">
                  Enter Process Name <span className="text-[#F04438]">*</span>
                </label>
                <div className="relative">
                  <button
                    onClick={() => setShowProcessDropdown((prev) => !prev)}
                    className="w-full h-[44px] rounded-[10px] border border-[#9AB6FF] px-4 text-[14px] leading-[20px] text-[#101828] flex items-center justify-between"
                  >
                    <span className={`${selectedProcess ? "text-[#101828]" : "text-[#B7BECA]"} truncate`}>
                      {selectedProcess || "Select Process"}
                    </span>
                    <span className="text-[#475467] text-[18px]">⌄</span>
                  </button>
                  {showProcessDropdown && (
                    <div className="absolute top-[50px] left-0 right-0 z-20 bg-white border border-[#E4E7EC] rounded-[10px] shadow-md max-h-[220px] overflow-y-auto">
                      {processOptions.length > 0 ? (
                        processOptions.map((processName) => (
                          <button
                            key={processName}
                            onClick={() => {
                              setSelectedProcess(processName);
                              setShowProcessDropdown(false);
                            }}
                            className="w-full text-left text-[12px] leading-[16px] px-3 py-2 hover:bg-[#F8FAFF]"
                          >
                            {processName}
                          </button>
                        ))
                      ) : (
                        <div className="px-3 py-2 text-[12px] leading-[16px] text-gray-500">
                          No process options available
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-2 pt-5 border-t border-[#EAECF0] flex justify-center gap-5">
            <button
              onClick={() => navigate(-1)}
              className="w-full sm:w-[358px] h-[48px] rounded-[10px] bg-[#F2F4F7] text-[16px] leading-[24px] font-semibold text-[#202020]"
            >
              Cancel
            </button>
            <button
              onClick={onCreate}
              className="w-full sm:w-[358px] h-[48px] rounded-[10px] bg-[#C8D3F5] text-[16px] leading-[24px] font-semibold text-white"
            >
              Create
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Addprocess;
