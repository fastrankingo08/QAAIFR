import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  TrendingUp,
  FileCheck,
  AlertTriangle,
  Activity,
  Upload,
  BarChart3,
  ChevronRight,
  Sparkles,
  Zap,
  Clock,
  ClipboardCheck,
  Package,
  Calendar,
  FileText,
  History,
} from "lucide-react";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from "recharts";
import Navbar from "../../components/Navbar";
import Sidebar from "../../components/Sidebar";
import { useGetDashboardQuery } from "../../store/apiSlice";
import { getErrorMessage } from "../../store/errorUtils";
import PerformanceAnalyticsPanel from "../../components/PerformanceAnalyticsPanel";
import ReworkReasonsTable from "../../components/ReworkReasonsTable";

type RecentBatchItem = {
  public_uuid: string;
  name: string;
  status: string;
  total_files: number;
  process_name: string;
  created_at: string;
};

type AlertItem = {
  type: "storage_warning" | "pending_backlog" | "high_rework";
  process_id?: number;
  process_name?: string;
  message: string;
  value?: number;
  severity?: "info" | "warning" | "critical";
};

type PeriodComparison = {
  files_change_percent?: number;
  quality_change_percent?: number;
  rework_change_percent?: number;
};

type DashboardApiResponse = {
  user: {
    id: number;
    public_uuid: string;
    email: string;
    first_name: string;
    last_name: string;
    role: string;
    last_login: string | null;
  };
  overview: {
    total_files: number;
    unique_files: number;
    completed_files: number;
    pending_files: number;
    failed_files: number;
    total_batches: number;
    total_qa_jobs: number;
    completed_qa_jobs: number;
    pending_qa_jobs: number;
    failed_qa_jobs: number;
    average_quality_score: number;
    storage_used_gb: number;
    storage_limit_gb: number | null;
    duplicate_files_count?: number;
    throughput_today?: number;
    throughput_yesterday?: number;
    avg_processing_time_minutes?: number;
  };
  graph_data?: {
    activity_timeline?: ActivityTimelinePoint[] | Array<{ date: string; files: number; batches: number }>;
    activity_timeline_data?: ActivityTimelinePoint[];
    timeline?: ActivityTimelinePoint[];
    daily_activity?: ActivityTimelinePoint[];
    period_breakdown?: ActivityTimelinePoint[];
    range_breakdown?: ActivityTimelinePoint[];
    process_distribution_pie?: Array<{ name: string; value: number; percentage?: number }>;
    quality_score_bar?: Array<{ name?: string; value?: number; category?: string; count?: number; color?: string }>;
    file_status_pie?: Array<{ name: string; value: number; color?: string }>;
    process_performance_bar?: Array<{ process_name: string; total_files: number; completed_files: number; completion_rate: number; average_quality_score: number }>;
    qa_jobs_status_pie?: Array<{ name: string; value: number; color?: string }>;
  } & Record<string, unknown>;
  process_distribution: Array<{
    process_id: number;
    process_name: string;
    process_type: string;
    is_active: boolean;
    total_files: number;
    total_batches: number;
    completed_files: number;
    pending_files: number;
    failed_files: number;
    total_qa_jobs: number;
    completed_qa_jobs: number;
    pending_qa_jobs: number;
    failed_qa_jobs: number;
    average_quality_score: number;
    last_activity: string;
    avg_time_minutes?: number;
    last_batch_at?: string;
  }>;
  accessible_processes: Array<{
    id: number;
    name: string;
    description: string;
    process_type: string;
    is_active: boolean;
  }>;
  recent_batches?: RecentBatchItem[];
  alerts?: AlertItem[];
  comparison?: PeriodComparison;
  recent_activity?: Array<{
    type: string;
    id: number;
    public_uuid: string;
    filename?: string;
    name?: string;
    status: string;
    created_at: string;
  }>;
  quality_metrics?: {
    average_score: number;
    total_scored_results: number;
    score_distribution?: { excellent?: number; good?: number; fair?: number; poor?: number };
  };
  generated_at?: string;
  date_filter?: { preset: string | null; start_date: string | null; end_date: string | null; applied: boolean };
};

type DateFilterKey =
  | "all"
  | "today"
  | "yesterday"
  | "this_week"
  | "this_month"
  | "quarterly"
  | "this_year"
  | "previous_year"
  | "custom";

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

const DATE_FILTER_OPTIONS: Array<{ key: DateFilterKey; label: string }> = [
  { key: "all", label: "All" },
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "this_week", label: "This week" },
  { key: "this_month", label: "This Month" },
  { key: "quarterly", label: "Quarterly" },
  { key: "this_year", label: "This Year" },
  { key: "previous_year", label: "Previous Year" },
  { key: "custom", label: "Custom Date" },
];

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

const Dashboard = () => {
  const navigate = useNavigate();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [showUploadDropdown, setShowUploadDropdown] = useState(false);
  const hideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [dateFilter, setDateFilter] = useState<DateFilterKey>("this_month");
  const [customRange, setCustomRange] = useState<{ startDate: string; endDate: string } | null>(null);
  const [showDateDropdown, setShowDateDropdown] = useState(false);
  const dateDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (dateDropdownRef.current && !dateDropdownRef.current.contains(e.target as Node)) {
        setShowDateDropdown(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const { data: dashboardData, isLoading: loading, error: queryError } = useGetDashboardQuery({
    date_filter: dateFilter === "all" ? undefined : dateFilter,
    start_date: dateFilter === "custom" ? customRange?.startDate : undefined,
    end_date: dateFilter === "custom" ? customRange?.endDate : undefined,
  });

  const error = queryError ? getErrorMessage(queryError, "Unable to load dashboard data.") : "";
  const toggleSidebar = () => setIsCollapsed((prev) => !prev);

  const overview = dashboardData?.overview;
  const processRows = dashboardData?.process_distribution || [];
  const uploadProcesses = dashboardData?.accessible_processes || [];
  const graphData = dashboardData?.graph_data;
  const user = dashboardData?.user;
  const recentBatches = dashboardData?.recent_batches || [];
  const alerts = dashboardData?.alerts || [];
  const comparison = dashboardData?.comparison;
  const recentActivity = dashboardData?.recent_activity || [];
  const qualityMetrics = dashboardData?.quality_metrics;
  const dateFilterApplied = dashboardData?.date_filter?.applied;

  const displayName = useMemo(() => {
    if (user?.first_name || user?.last_name) {
      return [user.first_name, user.last_name].filter(Boolean).join(" ").trim() || "there";
    }
    const email = localStorage.getItem("user_email") || user?.email;
    if (email) {
      const namePart = email.split("@")[0];
      return namePart.charAt(0).toUpperCase() + namePart.slice(1);
    }
    return "there";
  }, [user]);

  const activityTimeline = useMemo((): ActivityTimelinePoint[] => {
    const g = graphData as Record<string, unknown> | undefined;
    const rangeLabel = DATE_FILTER_OPTIONS.find((o) => o.key === dateFilter)?.label ?? dateFilter;

    const apiTimeline = g?.activity_timeline;
    if (Array.isArray(apiTimeline) && apiTimeline.length > 0) {
      const first = apiTimeline[0] as Record<string, unknown>;
      if (first?.date != null && (first?.files != null || first?.batches != null)) {
        const tot = overview?.total_files ?? 0;
        const comp = overview?.completed_files ?? 0;
        const fail = overview?.failed_files ?? 0;
        const ratioApproved = tot > 0 ? comp / tot : 0;
        const ratioRework = tot > 0 ? fail / tot : 0;
        return (apiTimeline as Array<{ date: string; files: number; batches: number }>)
          .filter((p) => (p.files ?? 0) > 0 || (p.batches ?? 0) > 0)
          .map((p) => {
            const files = p.files ?? 0;
            const approved = Math.round(files * ratioApproved);
            const rework = Math.round(files * ratioRework);
            return {
              name: p.date,
              value: files,
              total_files: files,
              approved_files: approved,
              rework_files: rework,
              range_label: p.date,
            };
          });
      }
    }

    const timelineKeys = [
      "activity_timeline_data",
      "timeline",
      "daily_activity",
      "period_breakdown",
      "range_breakdown",
    ];
    for (const key of timelineKeys) {
      const arr = g?.[key];
      if (Array.isArray(arr) && arr.length > 0) {
        const points = arr as ActivityTimelinePoint[];
        if (points.every((p) => p && (typeof p.name === "string" && (typeof p.value === "number" || typeof (p as { total_files?: number }).total_files === "number")))) {
          return points;
        }
      }
    }
    const rangeData = g?.[dateFilter];
    if (Array.isArray(rangeData) && rangeData.length > 0) {
      const points = rangeData as ActivityTimelinePoint[];
      if (points.every((p) => p && typeof p.name === "string")) return points;
    }

    const tot = overview?.total_files ?? 0;
    const comp = overview?.completed_files ?? 0;
    const fail = overview?.failed_files ?? 0;
    const pending = overview?.pending_files ?? 0;
    const duplicate = Math.max(0, tot - comp - fail - pending);
    if (tot >= 0) {
      return [
        {
          name: dateFilter === "custom" ? "Selected range" : rangeLabel,
          value: tot,
          total_files: tot,
          approved_files: comp,
          rejected_files: fail,
          rework_files: fail,
          duplicate_files: duplicate,
          range_label: dateFilter === "custom" && customRange?.startDate && customRange?.endDate
            ? `${customRange.startDate} – ${customRange.endDate}`
            : rangeLabel,
        },
      ];
    }

    const qualityBar = graphData?.quality_score_bar;
    if (Array.isArray(qualityBar) && qualityBar.length > 0) {
      const lastIdx = qualityBar.length - 1;
      return qualityBar.map((item, i) => {
        const val = typeof (item as { value?: number }).value === "number" ? (item as { value: number }).value : typeof (item as { count?: number }).count === "number" ? (item as { count: number }).count : tot;
        const label = (item as { name?: string }).name ?? (item as { category?: string }).category ?? String(i);
        return {
          name: label,
          value: val,
          total_files: val,
          approved_files: i === lastIdx ? comp : 0,
          rejected_files: i === lastIdx ? fail : 0,
          range_label: label,
        };
      });
    }

    const pie = graphData?.process_distribution_pie;
    if (Array.isArray(pie) && pie.length > 0) {
      return pie.map((item) => ({
        name: item.name,
        value: item.value,
        total_files: item.value,
        approved_files: 0,
        rejected_files: 0,
        range_label: item.name,
      }));
    }

    if (processRows.length > 0) {
      return processRows
        .filter((p) => (p.total_files ?? 0) > 0)
        .sort((a, b) => (b.last_activity || "").localeCompare(a.last_activity || ""))
        .slice(0, 12)
        .map((p) => ({
          name: p.process_name || `Process ${p.process_id}`,
          value: p.total_files ?? 0,
          total_files: p.total_files ?? 0,
          approved_files: p.completed_files ?? 0,
          rejected_files: p.failed_files ?? 0,
          range_label: p.last_activity ? new Date(p.last_activity).toLocaleDateString() : p.process_name,
        }));
    }

    return [];
  }, [graphData, overview, processRows, dateFilter, customRange]);

  const activeProcessCount = processRows.filter((p) => p.is_active).length;
  const totalFiles = overview?.total_files ?? 0;
  const completedFiles = overview?.completed_files ?? 0;
  const failedFiles = overview?.failed_files ?? 0;
  const approvalEfficiency = totalFiles ? (completedFiles / totalFiles) * 100 : 0;
  const rawQualityScore = Number(overview?.average_quality_score) || 0;
  const qualityScore = Number.isFinite(rawQualityScore) && rawQualityScore > 0
    ? rawQualityScore
    : (totalFiles > 0 ? approvalEfficiency : 0);
  const reworkRate = totalFiles ? (failedFiles / totalFiles) * 100 : 0;

  const activityDelta = useMemo(() => {
    if (activityTimeline.length < 2) return 0;
    const last = activityTimeline[activityTimeline.length - 1]?.value ?? 0;
    const prev = activityTimeline[activityTimeline.length - 2]?.value ?? 0;
    if (!prev) return 0;
    return ((last - prev) / prev) * 100;
  }, [activityTimeline]);

  const panelProcessName = "All Processes";

  const handleDateFilterChange = async (range: string) => {
    const typedRange = range as DateFilterKey;
    if (typedRange === "custom") {
      const startDateInput = window.prompt("Enter start date (YYYY-MM-DD)");
      if (!startDateInput) return;
      const endDateInput = window.prompt("Enter end date (YYYY-MM-DD)");
      if (!endDateInput) return;
      setCustomRange({ startDate: startDateInput, endDate: endDateInput });
      setDateFilter("custom");
      return;
    }
    setDateFilter(typedRange);
    setCustomRange(null);
  };

  const handleProcessSelect = (process: string, processId?: number) => {
    setShowUploadDropdown(false);
    navigate("/upload", { state: { selectedProcess: process, selectedProcessId: processId } });
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.06, delayChildren: 0.1 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 12 },
    visible: { opacity: 1, y: 0 },
  };

  const pendingFiles = overview?.pending_files ?? 0;
  const uniqueFiles = overview?.unique_files ?? totalFiles;
  const totalQaJobs = overview?.total_qa_jobs ?? 0;
  const completedQaJobs = overview?.completed_qa_jobs ?? 0;
  const pendingQaJobs = overview?.pending_qa_jobs ?? 0;
  const failedQaJobs = overview?.failed_qa_jobs ?? 0;
  const qaJobSuccessRate = totalQaJobs ? (completedQaJobs / totalQaJobs) * 100 : 0;

  const formatLastLogin = (dateStr: string | null) => {
    if (!dateStr) return "First login";
    const d = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return d.toLocaleDateString();
  };

  const PIE_COLORS = ["#2C71F6", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6", "#EC4899", "#06B6D4", "#84CC16"];

  const fileStatusPie = useMemo(() => {
    const data = graphData?.file_status_pie;
    if (Array.isArray(data) && data.length > 0) {
      return data.map((d, i) => ({ ...d, color: (d as { color?: string }).color ?? PIE_COLORS[i % PIE_COLORS.length] }));
    }
    if (totalFiles > 0) {
      return [
        { name: "Completed", value: completedFiles, color: "#10B981" },
        { name: "Pending", value: pendingFiles, color: "#F59E0B" },
        { name: "Failed", value: failedFiles, color: "#EF4444" },
        { name: "Other", value: Math.max(0, totalFiles - completedFiles - pendingFiles - failedFiles), color: "#94A3B8" },
      ].filter((d) => d.value > 0);
    }
    return [];
  }, [graphData?.file_status_pie, totalFiles, completedFiles, pendingFiles, failedFiles]);

  const processPieData = useMemo(() => {
    const data = graphData?.process_distribution_pie;
    if (Array.isArray(data) && data.length > 0) return data;
    return processRows
      .filter((p) => (p.total_files ?? 0) > 0)
      .slice(0, 8)
      .map((p) => ({ name: p.process_name || `Process ${p.process_id}`, value: p.total_files }));
  }, [graphData?.process_distribution_pie, processRows]);

  const qualityChange = comparison?.quality_change_percent ?? activityDelta;
  const filesChange = comparison?.files_change_percent;
  const reworkChange = comparison?.rework_change_percent;

  const statCards = [
    {
      label: "Quality Score",
      value: `${qualityScore.toFixed(1)}%`,
      subtext: typeof qualityChange === "number"
        ? (qualityChange >= 0 ? `↑ ${qualityChange.toFixed(1)}%` : `↓ ${Math.abs(qualityChange).toFixed(1)}%`) + " vs prev 7d"
        : activityDelta >= 0 ? `↑ ${activityDelta.toFixed(1)}% vs last period` : `↓ ${Math.abs(activityDelta).toFixed(1)}% vs last period`,
      icon: TrendingUp,
      gradient: "from-emerald-500/20 to-teal-500/10 dark:from-emerald-500/15 dark:to-teal-500/5",
      iconBg: "bg-emerald-500/20 dark:bg-emerald-500/25",
      iconColor: "text-emerald-600 dark:text-emerald-400",
      borderColor: "border-emerald-200/60 dark:border-emerald-800/50",
    },
    {
      label: "Completion Rate",
      value: `${approvalEfficiency.toFixed(1)}%`,
      subtext: typeof filesChange === "number"
        ? (filesChange >= 0 ? `↑ ${filesChange.toFixed(1)}%` : `↓ ${Math.abs(filesChange).toFixed(1)}%`) + " files vs prev 7d"
        : `${completedFiles.toLocaleString()} completed`,
      icon: FileCheck,
      gradient: "from-blue-500/20 to-indigo-500/10 dark:from-blue-500/15 dark:to-indigo-500/5",
      iconBg: "bg-blue-500/20 dark:bg-blue-500/25",
      iconColor: "text-blue-600 dark:text-blue-400",
      borderColor: "border-blue-200/60 dark:border-blue-800/50",
    },
    {
      label: "Rework Rate",
      value: `${reworkRate.toFixed(1)}%`,
      subtext: typeof reworkChange === "number"
        ? (reworkChange >= 0 ? `↑ ${reworkChange.toFixed(1)}%` : `↓ ${Math.abs(reworkChange).toFixed(1)}%`) + " vs prev 7d"
        : `${failedFiles.toLocaleString()} rework`,
      icon: AlertTriangle,
      gradient: "from-amber-500/20 to-orange-500/10 dark:from-amber-500/15 dark:to-orange-500/5",
      iconBg: "bg-amber-500/20 dark:bg-amber-500/25",
      iconColor: "text-amber-600 dark:text-amber-400",
      borderColor: "border-amber-200/60 dark:border-amber-800/50",
    },
    {
      label: "Active Processes",
      value: String(activeProcessCount).padStart(2, "0"),
      subtext: "Monitoring agents",
      icon: Activity,
      gradient: "from-violet-500/20 to-purple-500/10 dark:from-violet-500/15 dark:to-purple-500/5",
      iconBg: "bg-violet-500/20 dark:bg-violet-500/25",
      iconColor: "text-violet-600 dark:text-violet-400",
      borderColor: "border-violet-200/60 dark:border-violet-800/50",
    },
    {
      label: "Total Files",
      value: totalFiles.toLocaleString(),
      subtext: overview?.total_batches ? `${overview.total_batches} batches` : "All time",
      icon: BarChart3,
      gradient: "from-slate-500/20 to-slate-600/10 dark:from-slate-500/15 dark:to-slate-600/5",
      iconBg: "bg-slate-500/20 dark:bg-slate-500/25",
      iconColor: "text-slate-600 dark:text-slate-400",
      borderColor: "border-slate-200/60 dark:border-slate-800/50",
    },
  ];

  const throughputToday = overview?.throughput_today ?? 0;
  const throughputYesterday = overview?.throughput_yesterday ?? 0;

  const throughputLineData = useMemo(() => {
    if (activityTimeline.length >= 2) {
      const recent = activityTimeline.slice(-2);
      return recent.map((point, index) => ({
        name: index === 0 ? "Previous" : "Current",
        files: point.total_files ?? point.value ?? 0,
        fill: index === 0 ? "#94A3B8" : "#2C71F6",
      }));
    }
    if (throughputToday > 0 || throughputYesterday > 0) {
      return [
        { name: "Yesterday", files: throughputYesterday, fill: "#94A3B8" },
        { name: "Today", files: throughputToday, fill: "#2C71F6" },
      ];
    }
    return [];
  }, [activityTimeline, throughputToday, throughputYesterday]);

  const comparisonBarData = useMemo(() => {
    if (comparison && (comparison.files_change_percent != null || comparison.quality_change_percent != null || comparison.rework_change_percent != null)) {
      return [
        { metric: "Files", change: comparison.files_change_percent ?? 0, fill: comparison.files_change_percent != null && comparison.files_change_percent >= 0 ? "#10B981" : "#EF4444" },
        { metric: "Quality", change: comparison.quality_change_percent ?? 0, fill: comparison.quality_change_percent != null && comparison.quality_change_percent >= 0 ? "#10B981" : "#EF4444" },
        { metric: "Rework", change: comparison.rework_change_percent != null ? -comparison.rework_change_percent : 0, fill: comparison.rework_change_percent != null && comparison.rework_change_percent <= 0 ? "#10B981" : "#EF4444" },
      ];
    }
    return [];
  }, [comparison]);

  const qualityScoreBarData = useMemo(() => {
    const data = graphData?.quality_score_bar;
    if (Array.isArray(data) && data.length > 0) {
      return data.map((d) => {
        const valueCandidate = Number((d as { value?: number }).value);
        const countCandidate = Number((d as { count?: number }).count);
        const raw = Number.isFinite(valueCandidate)
          ? valueCandidate
          : Number.isFinite(countCandidate)
            ? countCandidate
            : 0;
        const val = Math.max(0, raw);
        const name = (d as { name?: string }).name ?? (d as { category?: string }).category ?? "Score";
        return { name, value: val };
      });
    }
    const score = Math.max(0, Number(qualityScore) || 0);
    return Number.isFinite(score) ? [{ name: "Overall", value: score }] : [];
  }, [graphData?.quality_score_bar, qualityScore]);

  const activityLineData = useMemo(() => {
    if (activityTimeline.length > 1) {
      return activityTimeline.map((p) => ({
        name: p.range_label || p.name,
        total: p.total_files ?? p.value,
        approved: p.approved_files ?? p.approved ?? 0,
        rework: p.rework_files ?? p.rework ?? p.rejected_files ?? p.rejected ?? p.failed ?? p.failed_files ?? 0,
      }));
    }
    return [];
  }, [activityTimeline]);

  const processPerformanceData = useMemo(() => {
    const data = graphData?.process_performance_bar;
    if (Array.isArray(data) && data.length > 0) {
      return data.filter((d) => Number((d as { total_files?: number }).total_files ?? 0) > 0);
    }
    return processRows
      .filter((p) => (p.total_files ?? 0) > 0)
      .map((p) => ({
        process_name: p.process_name || `Process ${p.process_id}`,
        total_files: p.total_files ?? 0,
        completed_files: p.completed_files ?? 0,
        completion_rate: p.total_files ? (p.completed_files / p.total_files) * 100 : 0,
        average_quality_score: p.average_quality_score ?? 0,
      }));
  }, [graphData?.process_performance_bar, processRows]);

  const qaJobsPieData = useMemo(() => {
    const data = graphData?.qa_jobs_status_pie;
    if (Array.isArray(data) && data.length > 0) return data.filter((d) => Number((d as { value?: number }).value ?? 0) > 0);
    if (totalQaJobs > 0) {
      return [
        { name: "Completed", value: completedQaJobs, color: "#4caf50" },
        { name: "Pending", value: pendingQaJobs, color: "#ff9800" },
        { name: "Failed", value: failedQaJobs, color: "#f44336" },
      ].filter((d) => d.value > 0);
    }
    return [];
  }, [graphData?.qa_jobs_status_pie, totalQaJobs, completedQaJobs, pendingQaJobs, failedQaJobs]);

  const scoreDistribution = qualityMetrics?.score_distribution;

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] dark:bg-gray-950">
      <Sidebar isCollapsed={isCollapsed} toggleSidebar={toggleSidebar} />

      <div
        className={`flex-1 transition-all duration-300 ${isCollapsed ? "pl-[72px]" : "pl-[240px]"}`}
      >
        <Navbar toggleSidebar={toggleSidebar} />

        <div className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-10 py-8">
          {/* Hero Section + Upload Dropdown */}
          <div className="relative mb-8">
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="relative overflow-visible rounded-2xl bg-gradient-to-br from-[#2C71F6] via-[#1d4ed8] to-[#1e3a8a] dark:from-[#2563eb] dark:via-[#1d4ed8] dark:to-[#1e3a8a] p-8 sm:p-10 shadow-xl shadow-blue-500/15 dark:shadow-blue-900/20"
            >
              <div className="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg width=\'60\' height=\'60\' viewBox=\'0 0 60 60\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%23ffffff\' fill-opacity=\'0.06\'%3E%3Cpath d=\'M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')] opacity-80" />
              <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
                <div>
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <Sparkles className="w-5 h-5 text-amber-300" />
                    <span className="text-blue-100 text-sm font-medium">{getGreeting()}</span>
                    {user?.role && (
                      <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-white/95 text-xs font-medium">
                        {user.role}
                      </span>
                    )}
                    {user?.last_login != null && (
                      <span className="flex items-center gap-1 text-blue-200/90 text-xs">
                        <Clock className="w-3.5 h-3.5" />
                        Last login: {formatLastLogin(user.last_login)}
                      </span>
                    )}
                  </div>
                  <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
                    Welcome back, {displayName}
                  </h1>
                  <p className="mt-2 text-blue-100/90 text-base max-w-md">
                    Here&apos;s your quality control overview. Track performance, approvals, and process health at a glance.
                  </p>
                </div>
                <div
                  className="flex items-center gap-3 relative"
                  onMouseEnter={() => {
                    if (hideTimeoutRef.current) {
                      clearTimeout(hideTimeoutRef.current);
                      hideTimeoutRef.current = null;
                    }
                    setShowUploadDropdown(true);
                  }}
                  onMouseLeave={() => {
                    hideTimeoutRef.current = window.setTimeout(() => {
                      setShowUploadDropdown(false);
                      hideTimeoutRef.current = null;
                    }, 180);
                  }}
                >
                  <div className="hidden sm:flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 backdrop-blur-sm border border-white/20">
                    <Zap className="w-5 h-5 text-amber-300" />
                    <span className="text-white font-semibold">AI Powered QC</span>
                  </div>
                  <button
                    onClick={() => setShowUploadDropdown((prev) => !prev)}
                  className="flex items-center gap-2 px-5 py-3 rounded-xl bg-white text-[#1d4ed8] font-semibold hover:bg-blue-50 hover:text-[#1e40af] dark:hover:bg-gray-100 transition-colors shadow-lg"
                  >
                    <Upload className="w-5 h-5" />
                    Upload Files
                  </button>
                  {showUploadDropdown && (
                  <div className="absolute right-0 top-full pt-2 w-56 z-50">
                    <div className="bg-white dark:bg-gray-900 rounded-xl shadow-xl border border-gray-200 dark:border-gray-700 py-1">
                      {uploadProcesses.length > 0 ? (
                        uploadProcesses.map((process) => (
                          <button
                            key={process.id}
                            onClick={() => handleProcessSelect(process.name, process.id)}
                            className="block w-full text-left px-4 py-3 text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition"
                          >
                            {process.name}
                          </button>
                        ))
                      ) : (
                        <div className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">No active processes</div>
                      )}
                    </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>

          {/* Global Date Filter */}
          <div className="flex flex-wrap items-center gap-4 mb-6" ref={dateDropdownRef}>
            <div className="flex items-center gap-2 shrink-0">
              <Calendar className="w-5 h-5 text-gray-500 dark:text-gray-400" />
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Date Filter</span>
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <div className="relative">
                <button
                  onClick={() => setShowDateDropdown((p) => !p)}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-200 font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition"
                >
                  {dateFilter === "custom" && customRange
                    ? `${customRange.startDate} – ${customRange.endDate}`
                    : DATE_FILTER_OPTIONS.find((o) => o.key === dateFilter)?.label ?? "This Year"}
                  <ChevronRight className={`w-4 h-4 transition-transform ${showDateDropdown ? "rotate-90" : ""}`} />
                </button>
                {showDateDropdown && (
                  <div className="absolute left-0 mt-2 w-48 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-xl py-1 z-50">
                    {DATE_FILTER_OPTIONS.map((opt) => (
                      <button
                        key={opt.key}
                        onClick={() => {
                          if (opt.key === "custom") {
                            const start = window.prompt("Start date (YYYY-MM-DD)");
                            if (!start) return;
                            const end = window.prompt("End date (YYYY-MM-DD)");
                            if (!end) return;
                            setCustomRange({ startDate: start, endDate: end });
                            setDateFilter("custom");
                          } else {
                            setDateFilter(opt.key);
                            setCustomRange(null);
                          }
                          setShowDateDropdown(false);
                        }}
                        className={`w-full text-left px-4 py-2.5 text-sm ${
                          dateFilter === opt.key ? "bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 font-medium" : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {dateFilter !== "all" && (
                <span className="text-xs text-gray-500 dark:text-gray-400 self-center">
                  All data filtered by selected range
                </span>
              )}
            </div>
          </div>

          {loading && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="mb-6 rounded-xl border border-blue-200/60 dark:border-blue-800/50 bg-blue-50/80 dark:bg-blue-950/30 p-4 flex items-center gap-3"
            >
              <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-blue-800 dark:text-blue-200 font-medium">Loading dashboard...</span>
            </motion.div>
          )}

          {error && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="mb-6 rounded-xl border border-red-200 dark:border-red-800/50 bg-red-50/80 dark:bg-red-950/30 p-4 text-red-700 dark:text-red-200"
            >
              {error}
            </motion.div>
          )}

          {/* Stats Cards */}
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-4"
          >
            {statCards.map((stat) => (
              <motion.div
                key={stat.label}
                variants={itemVariants}
                className={`group relative rounded-2xl p-5 border bg-white dark:bg-gray-900/80 dark:border-gray-800 shadow-sm hover:shadow-lg transition-all duration-300 ${stat.borderColor}`}
              >
                <div className={`absolute inset-0 rounded-2xl bg-gradient-to-br ${stat.gradient} opacity-0 group-hover:opacity-100 transition-opacity`} />
                <div className="relative flex items-start justify-between">
                  <div className={`p-2.5 rounded-xl ${stat.iconBg}`}>
                    <stat.icon className={`w-5 h-5 ${stat.iconColor}`} />
                  </div>
                  <span className="text-[10px] font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    {stat.label}
                  </span>
                </div>
                <div className="relative mt-4">
                  <div className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white tracking-tight">
                    {stat.value}
                  </div>
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{stat.subtext}</p>
                </div>
              </motion.div>
            ))}
          </motion.div>

          {/* Performance Analytics - primary summary near top */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.4 }}
            className="mb-8"
          >
            <PerformanceAnalyticsPanel
              activityTimeline={activityTimeline}
              processName={panelProcessName}
              qualityScore={qualityScore}
              totalFiles={totalFiles}
              completedFiles={completedFiles}
              failedFiles={failedFiles}
              approvalEfficiency={approvalEfficiency}
              selectedRangeLabel={
                dateFilter === "custom" && customRange
                  ? `${customRange.startDate} – ${customRange.endDate}`
                  : DATE_FILTER_OPTIONS.find((o) => o.key === dateFilter)?.label || "This Year"
              }
              rangeOptions={DATE_FILTER_OPTIONS.map((o) => ({ key: o.key, label: o.label }))}
              onRangeChange={handleDateFilterChange}
              rangeLoading={loading}
              onOpenSummary={() => navigate("/allprocesses")}
            />
          </motion.div>

          {/* Activity Timeline Line Chart */}
          {activityLineData.length > 1 && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2, duration: 0.35 }}
              className="mb-8"
            >
              <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900/80 p-5">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Activity Timeline</h3>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={activityLineData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" className="dark:stroke-gray-700" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#94A3B8" />
                      <YAxis tick={{ fontSize: 11 }} stroke="#94A3B8" />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="total" name="Total" stroke="#2C71F6" strokeWidth={2} dot={{ r: 4 }} />
                      <Line type="monotone" dataKey="approved" name="Completed" stroke="#10B981" strokeWidth={2} dot={{ r: 4 }} />
                      <Line type="monotone" dataKey="rework" name="Rework" stroke="#F59E0B" strokeWidth={2} dot={{ r: 4 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </motion.div>
          )}

          {/* Analytics Charts Row - below Activity Timeline */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.18, duration: 0.35 }}
            className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8"
          >
            {/* Throughput Line/Bar */}
            {throughputLineData.length > 0 && (
              <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900/80 p-5">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Throughput Trend</h3>
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={throughputLineData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" className="dark:stroke-gray-700" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#94A3B8" />
                      <YAxis tick={{ fontSize: 11 }} stroke="#94A3B8" />
                      <Tooltip formatter={(v: number) => [v.toLocaleString(), "Files"]} />
                      <Bar dataKey="files" fill="#2C71F6" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Period Comparison Bar */}
            {comparisonBarData.length > 0 && (
              <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900/80 p-5">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">7-Day Comparison</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">Change vs previous 7 days</p>
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={comparisonBarData} layout="vertical" margin={{ top: 8, right: 8, left: 50, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" className="dark:stroke-gray-700" horizontal={false} />
                      <XAxis type="number" tick={{ fontSize: 10 }} tickFormatter={(v) => `${v}%`} stroke="#94A3B8" />
                      <YAxis type="category" dataKey="metric" tick={{ fontSize: 11 }} stroke="#94A3B8" width={50} />
                      <Tooltip formatter={(v: number) => [`${v >= 0 ? "+" : ""}${v.toFixed(1)}%`, "Change"]} />
                      <Bar dataKey="change" radius={[0, 4, 4, 0]}>
                        {comparisonBarData.map((entry, i) => (
                          <Cell key={i} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Quality Score Bar */}
            {qualityScoreBarData.length > 0 && (
              <div className="rounded-2xl border border-emerald-200/60 dark:border-emerald-800/50 bg-gradient-to-br from-emerald-50/50 to-white dark:from-emerald-950/20 dark:to-gray-900/80 p-5 shadow-sm">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-1">Quality Score</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">Hover chart for details</p>
                <div className="h-40">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={qualityScoreBarData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" className="dark:stroke-gray-700" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#94A3B8" />
                      <YAxis domain={[0, "auto"]} tick={{ fontSize: 11 }} stroke="#94A3B8" />
                      <Tooltip
                        formatter={(v: number) => [`${Number.isFinite(Number(v)) ? Number(v).toFixed(1) : "—"}%`, "Score"]}
                        contentStyle={{ borderRadius: "10px", border: "1px solid #E5E7EB", boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }}
                      />
                      <Bar dataKey="value" fill="#10B981" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 rounded-lg bg-emerald-100/80 dark:bg-emerald-900/30 px-3 py-2 border border-emerald-200/50 dark:border-emerald-800/50">
                  <span className="text-xs font-medium text-emerald-800 dark:text-emerald-200">Current Score</span>
                  <span className="text-lg font-bold text-emerald-700 dark:text-emerald-300">
                    {(() => {
                      const score = Number(overview?.average_quality_score ?? qualityScore ?? 0);
                      return Number.isFinite(score) ? `${score.toFixed(1)}%` : "—";
                    })()}
                  </span>
                </div>
              </div>
            )}
          </motion.div>

          {/* QA Jobs & Charts Row */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.35 }}
            className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8"
          >
            {/* QA Jobs Summary */}
            <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900/80 p-5">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-blue-500" />
                QA Jobs Summary
              </h3>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600 dark:text-gray-400">Completed</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">{completedQaJobs.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600 dark:text-gray-400">Pending</span>
                  <span className="font-semibold text-amber-600 dark:text-amber-400">{pendingQaJobs.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600 dark:text-gray-400">Failed</span>
                  <span className="font-semibold text-red-600 dark:text-red-400">{failedQaJobs.toLocaleString()}</span>
                </div>
                <div className="pt-2 border-t border-gray-100 dark:border-gray-800">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Success Rate</span>
                    <span className="font-bold text-gray-900 dark:text-white">{qaJobSuccessRate.toFixed(1)}%</span>
                  </div>
                  <div className="mt-1.5 h-2 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all"
                      style={{ width: `${Math.min(100, qaJobSuccessRate)}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* File Status */}
            {fileStatusPie.length > 0 && (
              <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900/80 p-5">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">File Status</h3>
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={fileStatusPie}
                        cx="50%"
                        cy="50%"
                        innerRadius={40}
                        outerRadius={65}
                        paddingAngle={2}
                        dataKey="value"
                        nameKey="name"
                      >
                        {fileStatusPie.map((entry, i) => (
                          <Cell key={i} fill={(entry as { color?: string }).color ?? PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(v: number) => [v.toLocaleString(), ""]}
                        contentStyle={{ borderRadius: "8px", border: "1px solid rgba(0,0,0,0.08)" }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 justify-center">
                  {fileStatusPie.map((d, i) => (
                    <span key={d.name} className="flex items-center gap-1.5 text-xs">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ background: (d as { color?: string }).color ?? PIE_COLORS[i % PIE_COLORS.length] }}
                      />
                      {d.name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Process Distribution Pie */}
            {processPieData.length > 0 && (
              <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900/80 p-5">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Process Distribution</h3>
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={processPieData}
                        cx="50%"
                        cy="50%"
                        innerRadius={40}
                        outerRadius={65}
                        paddingAngle={2}
                        dataKey="value"
                        nameKey="name"
                      >
                        {processPieData.map((_, i) => (
                          <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(v: number) => [v.toLocaleString(), ""]}
                        contentStyle={{ borderRadius: "8px", border: "1px solid rgba(0,0,0,0.08)" }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 justify-center max-h-12 overflow-y-auto">
                  {processPieData.slice(0, 6).map((d, i) => (
                    <span key={d.name} className="flex items-center gap-1.5 text-xs">
                      <span className="w-2 h-2 rounded-full" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                      <span className="truncate max-w-[80px]">{d.name}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </motion.div>

          {/* Process Performance & QA Jobs Pie */}
          {(processPerformanceData.length > 0 || qaJobsPieData.length > 0) && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.22, duration: 0.35 }}
              className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8"
            >
              {processPerformanceData.length > 0 && (
                <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900/80 p-5 shadow-lg shadow-gray-200/50 dark:shadow-none overflow-hidden relative">
                  <div className="absolute inset-0 bg-gradient-to-br from-blue-50/30 via-transparent to-emerald-50/20 dark:from-blue-950/10 dark:to-emerald-950/10 pointer-events-none" />
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4 relative flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-blue-500" />
                    Process Performance
                  </h3>
                  <div className="h-52 relative">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={processPerformanceData} layout="vertical" margin={{ top: 12, right: 12, left: 95, bottom: 8 }}>
                        <defs>
                          <linearGradient id="barCompletion" x1="0" y1="0" x2="1" y2="0">
                            <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.9} />
                            <stop offset="100%" stopColor="#1d4ed8" stopOpacity={1} />
                          </linearGradient>
                          <linearGradient id="barQuality" x1="0" y1="0" x2="1" y2="0">
                            <stop offset="0%" stopColor="#34d399" stopOpacity={0.9} />
                            <stop offset="100%" stopColor="#059669" stopOpacity={1} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" className="dark:stroke-gray-700" horizontal={false} vertical={false} />
                        <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10 }} tickFormatter={(v) => `${v}%`} stroke="#94A3B8" />
                        <YAxis type="category" dataKey="process_name" tick={{ fontSize: 11 }} stroke="#94A3B8" width={90} />
                        <Tooltip
                          contentStyle={{ borderRadius: "12px", border: "1px solid #e5e7eb", boxShadow: "0 4px 12px rgba(0,0,0,0.08)" }}
                          formatter={(v: number, n: string) => [n === "completion_rate" ? `${Number(v).toFixed(1)}%` : Number(v).toFixed(1), n === "completion_rate" ? "Completion Rate" : n === "average_quality_score" ? "Quality Score" : n]}
                        />
                        <Bar dataKey="completion_rate" name="Completion Rate" fill="url(#barCompletion)" radius={[0, 6, 6, 0]} barSize={18} isAnimationActive animationDuration={800} />
                        <Bar dataKey="average_quality_score" name="Quality Score" fill="url(#barQuality)" radius={[0, 6, 6, 0]} barSize={18} isAnimationActive animationDuration={800} animationBegin={150} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
              {qaJobsPieData.length > 0 && (
                <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900/80 p-5 shadow-lg shadow-gray-200/50 dark:shadow-none overflow-hidden relative">
                  <div className="absolute inset-0 bg-gradient-to-br from-emerald-50/30 via-transparent to-blue-50/20 dark:from-emerald-950/10 dark:to-blue-950/10 pointer-events-none" />
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4 relative flex items-center gap-2">
                    <ClipboardCheck className="w-4 h-4 text-emerald-500" />
                    QA Jobs Status
                  </h3>
                  <div className="h-52 flex items-center gap-6 relative">
                    <div className="flex-1 h-full min-h-[180px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <defs>
                            {qaJobsPieData.map((d, i) => {
                              const c = (d as { color?: string }).color ?? PIE_COLORS[i % PIE_COLORS.length];
                              return (
                                <radialGradient key={i} id={`qaGrad-${i}`} cx="50%" cy="50%" r="50%">
                                  <stop offset="0%" stopColor={c} stopOpacity={1} />
                                  <stop offset="100%" stopColor={c} stopOpacity={0.75} />
                                </radialGradient>
                              );
                            })}
                          </defs>
                          <Pie
                            data={qaJobsPieData}
                            cx="50%"
                            cy="50%"
                            innerRadius={42}
                            outerRadius={62}
                            paddingAngle={3}
                            dataKey="value"
                            nameKey="name"
                            isAnimationActive
                            animationDuration={600}
                            animationBegin={0}
                          >
                            {qaJobsPieData.map((d, i) => (
                              <Cell key={i} fill={`url(#qaGrad-${i})`} stroke="rgba(255,255,255,0.4)" strokeWidth={1} />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{ borderRadius: "12px", border: "1px solid #e5e7eb", boxShadow: "0 4px 12px rgba(0,0,0,0.08)" }}
                            formatter={(v: number, name: string) => [`${Number(v).toLocaleString()} files`, name]}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="flex flex-col gap-3">
                      {qaJobsPieData.map((d, i) => (
                        <div key={d.name} className="flex items-center gap-2.5">
                          <span className="w-3.5 h-3.5 rounded-full shadow-sm" style={{ background: (d as { color?: string }).color ?? PIE_COLORS[i % PIE_COLORS.length] }} />
                          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                            {d.name}: <span className="font-semibold text-gray-900 dark:text-white">{(d as { value?: number }).value?.toLocaleString() ?? 0} files</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {/* Quality Score Distribution */}
          {scoreDistribution && (scoreDistribution.excellent ?? 0) + (scoreDistribution.good ?? 0) + (scoreDistribution.fair ?? 0) + (scoreDistribution.poor ?? 0) > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.23, duration: 0.35 }}
              className="mb-8"
            >
              <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900/80 p-5">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Score Distribution</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="rounded-xl bg-emerald-50 dark:bg-emerald-900/20 p-3 border border-emerald-200/50 dark:border-emerald-800/50">
                    <div className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">Excellent (≥90%)</div>
                    <div className="text-xl font-bold text-emerald-700 dark:text-emerald-300">{(scoreDistribution.excellent ?? 0).toLocaleString()}</div>
                  </div>
                  <div className="rounded-xl bg-green-50 dark:bg-green-900/20 p-3 border border-green-200/50 dark:border-green-800/50">
                    <div className="text-xs text-green-600 dark:text-green-400 font-medium">Good (70-89%)</div>
                    <div className="text-xl font-bold text-green-700 dark:text-green-300">{(scoreDistribution.good ?? 0).toLocaleString()}</div>
                  </div>
                  <div className="rounded-xl bg-amber-50 dark:bg-amber-900/20 p-3 border border-amber-200/50 dark:border-amber-800/50">
                    <div className="text-xs text-amber-600 dark:text-amber-400 font-medium">Fair (50-69%)</div>
                    <div className="text-xl font-bold text-amber-700 dark:text-amber-300">{(scoreDistribution.fair ?? 0).toLocaleString()}</div>
                  </div>
                  <div className="rounded-xl bg-red-50 dark:bg-red-900/20 p-3 border border-red-200/50 dark:border-red-800/50">
                    <div className="text-xs text-red-600 dark:text-red-400 font-medium">Poor (&lt;50%)</div>
                    <div className="text-xl font-bold text-red-700 dark:text-red-300">{(scoreDistribution.poor ?? 0).toLocaleString()}</div>
                  </div>
                </div>
                {qualityMetrics?.total_scored_results != null && (
                  <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">Total scored: {qualityMetrics.total_scored_results.toLocaleString()}</p>
                )}
              </div>
            </motion.div>
          )}

          {/* Recent Activity */}
          {recentActivity.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.24, duration: 0.35 }}
              className="mb-8"
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                  <History className="w-5 h-5 text-blue-500" />
                  Recent Activity
                </h2>
              </div>
              <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900/80 p-4">
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {recentActivity.slice(0, 10).map((item, i) => (
                    <div
                      key={`${item.type}-${item.id}-${i}`}
                      className="flex items-center justify-between py-2 px-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800/50 transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <FileText className="w-4 h-4 text-gray-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-gray-900 dark:text-white truncate">
                            {item.type === "batch_created" ? (item as { name?: string }).name : (item as { filename?: string }).filename}
                          </div>
                          <div className="text-xs text-gray-500 dark:text-gray-400">
                            {item.type === "batch_created" ? "Batch" : "File"} · {new Date(item.created_at).toLocaleString()}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full ${
                            item.status === "completed" ? "bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-400" :
                            item.status === "failed" ? "bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-400" :
                            "bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-400"
                          }`}
                        >
                          {item.status}
                        </span>
                        {item.type === "file_upload" && (
                          <button
                            onClick={() => navigate(`/single-file-result/${item.public_uuid}`)}
                            className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
                          >
                            View
                          </button>
                        )}
                        {item.type === "batch_created" && (
                          <button
                            onClick={() => navigate(`/singlebatchview/${item.public_uuid}`)}
                            className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
                          >
                            View
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {/* Recent Batches */}
          {recentBatches.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.22, duration: 0.35 }}
              className="mb-8"
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                  <Package className="w-5 h-5 text-blue-500" />
                  Recent Batches
                </h2>
                <button
                  onClick={() => navigate("/batches")}
                  className="flex items-center gap-1 text-sm font-medium text-[#2C71F6] hover:text-[#1d4ed8] dark:text-blue-400 dark:hover:text-blue-300 transition"
                >
                  View all
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {recentBatches.map((batch) => (
                  <button
                    key={batch.public_uuid}
                    onClick={() => navigate(`/singlebatchview/${batch.public_uuid}`)}
                    className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900/80 p-4 text-left hover:border-blue-300 dark:hover:border-blue-700 hover:shadow-md transition"
                  >
                    <div className="font-medium text-gray-900 dark:text-white truncate">{batch.name}</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">{batch.process_name}</div>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">{batch.total_files} files</span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full ${
                          batch.status?.toLowerCase() === "completed"
                            ? "bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-400"
                            : batch.status?.toLowerCase() === "failed"
                              ? "bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-400"
                              : "bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-400"
                        }`}
                      >
                        {batch.status || "Processing"}
                      </span>
                    </div>
                    <div className="text-[10px] text-gray-400 dark:text-gray-500 mt-1">
                      {batch.created_at ? new Date(batch.created_at).toLocaleDateString() : ""}
                    </div>
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {/* Process Distribution */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.4 }}
            className="mt-8"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Process Distribution</h2>
              <button
                onClick={() => navigate("/allprocesses")}
                className="flex items-center gap-1 text-sm font-medium text-[#2C71F6] hover:text-[#1d4ed8] dark:text-blue-400 dark:hover:text-blue-300 transition"
              >
                View all
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <ReworkReasonsTable rows={processRows} />
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
