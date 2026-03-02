import { useEffect, useRef, useState } from "react";
import AiSummaryChart from "./AiSummaryChart";

type ActivityTimelinePoint = {
  name: string;
  value: number;
  total_files?: number;
  approved?: number;
  approved_files?: number;
  duplicate?: number;
  duplicate_files?: number;
  rework?: number;
  rework_files?: number;
  reject?: number;
  rejected?: number;
  rejected_files?: number;
  failed?: number;
  failed_files?: number;
  start_date?: string;
  end_date?: string;
  range_label?: string;
};

type TimeRangeOption = {
  key: string;
  label: string;
};
interface PerformanceAnalyticsPanelProps {
  activityTimeline: ActivityTimelinePoint[];
  processName?: string;
  qualityScore?: number;
  totalFiles: number;
  completedFiles: number;
  failedFiles: number;
  approvalEfficiency: number;
  selectedRangeLabel: string;
  rangeOptions: TimeRangeOption[];
  onRangeChange: (key: string) => void;
  rangeLoading?: boolean;
  onOpenSummary: () => void;
}

const PerformanceAnalyticsPanel = ({
  activityTimeline,
  processName,
  qualityScore,
  totalFiles,
  completedFiles,
  failedFiles,
  approvalEfficiency,
  selectedRangeLabel,
  rangeOptions,
  onRangeChange,
  rangeLoading,
  onOpenSummary,
}: PerformanceAnalyticsPanelProps) => {
  const displayProcessName = processName?.trim() || "Process";
  const processInitial = displayProcessName.charAt(0).toUpperCase();
  const progressValue = Math.max(0, Math.min(100, Math.round(approvalEfficiency)));
  const [showRangeDropdown, setShowRangeDropdown] = useState(false);
  const rangeDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onClickOutside = (event: MouseEvent) => {
      if (!rangeDropdownRef.current) return;
      if (!rangeDropdownRef.current.contains(event.target as Node)) {
        setShowRangeDropdown(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, []);

  return (
    <div className="bg-white dark:bg-[#111827] rounded-xl border border-gray-200 dark:border-gray-700 shadow-[0_1px_2px_rgba(16,24,40,0.06)] mb-4">
      <div className="flex flex-col lg:flex-row lg:items-center gap-3 p-4 border-b border-gray-100 dark:border-gray-700">
        <div className="text-[20px] leading-[26px] font-semibold text-[#202020] dark:text-white">
          Performance Analytics
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 p-4">
        <div className="lg:col-span-2 border border-gray-200 dark:border-gray-700 rounded-xl p-4 bg-white dark:bg-[#111827] shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-gray-800 dark:text-white">
              <span className="w-2 h-2 rounded-full bg-[#2C71F6]" />
              {displayProcessName}
            </div>
            <div className="relative" ref={rangeDropdownRef}>
              <button
                onClick={() => setShowRangeDropdown((prev) => !prev)}
                className="text-[11px] px-2 py-1 rounded-md border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-white inline-flex items-center gap-1 bg-white dark:bg-[#111827]"
                disabled={rangeLoading}
              >
                {rangeLoading ? "Loading..." : selectedRangeLabel}
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M6 9L12 15L18 9"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
              {showRangeDropdown && (
                <div className="absolute right-0 mt-2 w-40 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#111827] shadow-lg z-20 py-1">
                  {rangeOptions.map((option) => (
                    <button
                      key={option.key}
                      onClick={() => {
                        onRangeChange(option.key);
                        setShowRangeDropdown(false);
                      }}
                      className="w-full text-left px-3 py-2 text-sm text-gray-700 dark:text-white hover:bg-gray-50 dark:hover:bg-gray-800"
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          <AiSummaryChart data={activityTimeline} qualityScore={qualityScore} />
        </div>

        <div className="relative overflow-hidden border border-blue-200/60 dark:border-blue-800/50 rounded-2xl p-5 bg-gradient-to-br from-blue-50/50 via-white to-emerald-50/30 dark:from-blue-950/30 dark:via-gray-900 dark:to-emerald-950/20 shadow-lg">
          <div className="absolute top-0 right-0 w-24 h-24 rounded-full bg-blue-400/10 -translate-y-1/2 translate-x-1/2" />
          <div className="absolute bottom-0 left-0 w-16 h-16 rounded-full bg-emerald-400/10 translate-y-1/2 -translate-x-1/2" />
          <div className="relative">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center shadow-md">
                  <span className="text-white font-bold text-lg">{processInitial}</span>
                </div>
                <div>
                  <div className="text-base font-bold text-gray-900 dark:text-white">{displayProcessName}</div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">Healthy</span>
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Total Files</div>
                <div className="text-2xl font-bold text-gray-900 dark:text-white">{totalFiles.toLocaleString()}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 mb-4">
              <div className="rounded-xl bg-white/80 dark:bg-gray-800/50 p-2.5 border border-gray-100 dark:border-gray-700" title="Total files">
                <div className="text-[10px] text-gray-500 dark:text-gray-400">Total Files</div>
                <div className="font-semibold text-gray-900 dark:text-white">{totalFiles.toLocaleString()}</div>
              </div>
              <div className="rounded-xl bg-emerald-50/80 dark:bg-emerald-900/20 p-2.5 border border-emerald-200/50 dark:border-emerald-800/50" title="Completed files">
                <div className="text-[10px] text-emerald-600 dark:text-emerald-400">Completed Files</div>
                <div className="font-semibold text-emerald-700 dark:text-emerald-300">{completedFiles.toLocaleString()}</div>
              </div>
              <div className="rounded-xl bg-amber-50/80 dark:bg-amber-900/20 p-2.5 border border-amber-200/50 dark:border-amber-800/50" title="Rework files">
                <div className="text-[10px] text-amber-600 dark:text-amber-400">Rework Files</div>
                <div className="font-semibold text-amber-700 dark:text-amber-300">{failedFiles.toLocaleString()}</div>
              </div>
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400 mb-3" title="Duplicate files (by hash)">
              Duplicate Files: {Math.max(0, totalFiles - completedFiles - failedFiles).toLocaleString()}
            </div>

            <div className="mb-4">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-medium text-gray-600 dark:text-gray-400">Progress</span>
                <span className="font-bold text-gray-900 dark:text-white">{progressValue}%</span>
              </div>
              <div className="h-2.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-emerald-600 rounded-full transition-all duration-500"
                  style={{ width: `${progressValue}%` }}
                />
              </div>
            </div>

            <button
              onClick={onOpenSummary}
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition shadow-md hover:shadow-lg flex items-center justify-center gap-2"
            >
              View Details
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M5 12h14M12 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PerformanceAnalyticsPanel;

