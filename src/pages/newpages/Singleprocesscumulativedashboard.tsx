import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
} from "recharts";
import { ChevronDown, ChevronUp, ArrowLeft, Download, RefreshCw, BarChart3, ChevronRight, Search } from "lucide-react";
import Navbar from "../../components/Navbar";
import Sidebar from "../../components/Sidebar";
import { useGetCumulativeOverallQuery, useGetCumulativeProcessQuery } from "../../store/apiSlice";
import { getErrorMessage } from "../../store/errorUtils";

interface ProcessDashboardApiResponse {
  process: {
    id: number;
    name: string;
    description?: string;
  };
  batch_info?: {
    batch_name?: string;
    batch_uuid?: string;
    batch_period?: {
      start: string | null;
      end: string | null;
    };
    uploaded_at?: string | null;
    uploaded_by?: string | null;
  };
  statistics?: {
    total_calls_analyzed?: number;
    calls_approved?: number;
    calls_rejected?: number;
    conditional_review?: number;
    approval_rate?: number;
    rejection_rate?: number;
    review_rate?: number;
  };
  kpi_cards?: {
    overall_approval_rate: number;
    average_quality_score: number;
    cumulative_satisfaction: number;
    rejection_rate: number;
  };
  checklist_cumulative: Array<{
    id: string;
    question: string;
    is_fatal: boolean;
    yes_count: number;
    no_count: number;
    partial_count: number;
    yes_percentage: number;
  }>;
  graph_data?: {
    status_distribution_pie?: Array<{ label?: string; name?: string; value: number; color?: string }>;
    checklist_performance_bar?: Array<{
      question: string;
      question_id: string;
      is_fatal: boolean;
      yes_count: number;
      no_count: number;
      partial_count: number;
      yes_percentage: number;
      total_responses: number;
    }>;
    checklist_yes_rate_bar?: Array<{
      question: string;
      question_id: string;
      is_fatal: boolean;
      yes_percentage: number;
      yes_count: number;
      total_responses: number;
    }>;
    quality_score_histogram?: Array<{ range: string; count: number; color?: string }>;
    fatal_comparison_bar?: Array<{
      category: string;
      average_yes_rate: number;
      count: number;
      color?: string;
    }>;
  };
}

type ChecklistRow = {
  id: string;
  question: string;
  yes: number;
  no: number;
  partial: number;
  yesPct: number;
  isFatal: boolean;
};

type RecentNumber = {
  phone: string;
  status: "Verified" | "Pending" | "Failed";
  count: number;
  updated: string;
  updatedRaw: string;
};

type NumbersSortKey = "phone" | "status" | "count" | "updated";
type ChecklistSortKey = "question" | "yes" | "no" | "partial" | "yesPct" | "status";

const CHART_COLORS = ["#17C3A5", "#5B6CFA", "#F78B3D", "#2EC2FF", "#FF4D4F"];

const mapStatus = (value: string): RecentNumber["status"] => {
  const normalized = (value || "").toLowerCase();
  if (normalized === "verified" || normalized === "approved") return "Verified";
  if (normalized === "failed" || normalized === "rejected") return "Failed";
  return "Pending";
};

const statusBadgeClass = (status: RecentNumber["status"]) => {
  if (status === "Verified") return "border-emerald-200 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800";
  if (status === "Pending") return "border-amber-200 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800";
  return "border-red-200 bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400 dark:border-red-800";
};

const formatRelative = (value: string) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  const mins = Math.max(0, Math.floor((Date.now() - d.getTime()) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  return d.toLocaleDateString();
};

const formatDate = (value: string | null | undefined) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const day = d.getDate();
  const month = d.toLocaleDateString("en-US", { month: "short" });
  const year = d.getFullYear();
  return `${day} ${month}, ${year}`;
};

const formatDateTime = (value: string | null | undefined) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const day = d.getDate();
  const month = d.toLocaleDateString("en-US", { month: "short" });
  const year = d.getFullYear();
  const timeStr = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
  return `${day} ${month}, ${year}, ${timeStr}`;
};

const displayNumber = (value: number | null | undefined) =>
  typeof value === "number" && Number.isFinite(value) ? value.toLocaleString() : "";

const displayPercent = (value: number | null | undefined, digits = 1) =>
  typeof value === "number" && Number.isFinite(value) ? `${value.toFixed(digits)}%` : "";

const Singleprocesscumulativedashboard = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [openSections, setOpenSections] = useState<string[]>([]);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [phoneSearch, setPhoneSearch] = useState("");
  const [numbersSortKey, setNumbersSortKey] = useState<NumbersSortKey>("updated");
  const [numbersSortDir, setNumbersSortDir] = useState<"asc" | "desc">("desc");
  const [checklistSearch, setChecklistSearch] = useState("");
  const [checklistSortKey, setChecklistSortKey] = useState<ChecklistSortKey>("question");
  const [checklistSortDir, setChecklistSortDir] = useState<"asc" | "desc">("asc");
  const exportContentRef = useRef<HTMLDivElement>(null);

  const selectedProcessName =
    (location.state?.selectedProcess as string | undefined) ||
    searchParams.get("process_name") ||
    "";
  const selectedProcessIdFromState = location.state?.processId as number | undefined;
  const selectedProcessIdFromQuery = Number(searchParams.get("process_id"));
  const selectedProcessId =
    selectedProcessIdFromState ??
    (Number.isFinite(selectedProcessIdFromQuery) && selectedProcessIdFromQuery > 0
      ? selectedProcessIdFromQuery
      : null);

  const { data: overallData } = useGetCumulativeOverallQuery(50);
  const resolvedProcessId = useMemo(() => {
    if (selectedProcessId) return selectedProcessId;
    if (selectedProcessName && overallData?.processes) {
      const matched = overallData.processes.find(
        (p) => p.process_name?.toLowerCase() === selectedProcessName.toLowerCase()
      );
      return matched?.process_id ?? null;
    }
    return null;
  }, [selectedProcessId, selectedProcessName, overallData]);

  const { data: processData, isLoading: processLoading, error: processError, refetch } = useGetCumulativeProcessQuery(
    resolvedProcessId!,
    { skip: resolvedProcessId == null }
  );

  const dashboardData = useMemo(() => {
    if (!processData) return null;
    const payload = (processData as Record<string, unknown>)?.data ?? processData;
    const typed = payload as unknown as ProcessDashboardApiResponse;
    return typed?.process ? typed : (processData as unknown as ProcessDashboardApiResponse);
  }, [processData]);

  const recentNumbers = useMemo(() => {
    if (!overallData?.recent_unique_numbers || resolvedProcessId == null) return [];
    return (overallData.recent_unique_numbers as Array<{
      phone_number: string;
      process_id: number;
      result_status: string;
      cumulative_count?: number;
      last_updated: string;
    }>)
      .filter((item) => item.process_id === resolvedProcessId)
      .map((item) => ({
        phone: item.phone_number,
        status: mapStatus(item.result_status),
        count: item.cumulative_count ?? 0,
        updated: formatRelative(item.last_updated),
        updatedRaw: item.last_updated || "",
      }));
  }, [overallData, resolvedProcessId]);

  const filteredAndSortedNumbers = useMemo(() => {
    const q = phoneSearch.trim().toLowerCase();
    let arr = q
      ? recentNumbers.filter((n) => n.phone.toLowerCase().includes(q))
      : [...recentNumbers];
    const mult = numbersSortDir === "asc" ? 1 : -1;
    arr.sort((a, b) => {
      let cmp = 0;
      if (numbersSortKey === "phone") cmp = a.phone.localeCompare(b.phone, undefined, { sensitivity: "base" });
      else if (numbersSortKey === "status") cmp = a.status.localeCompare(b.status, undefined, { sensitivity: "base" });
      else if (numbersSortKey === "count") cmp = a.count - b.count;
      else cmp = new Date(a.updatedRaw).getTime() - new Date(b.updatedRaw).getTime();
      return mult * cmp;
    });
    return arr;
  }, [recentNumbers, phoneSearch, numbersSortKey, numbersSortDir]);

  const loading = processLoading;
  const error =
    resolvedProcessId == null && selectedProcessName
      ? "Process ID missing. Open this page from cumulative results cards."
      : processError
        ? getErrorMessage(processError, "Failed to load process cumulative dashboard.")
        : "";

  const isAccessDenied = useMemo(() => {
    if (!processError) return false;
    const status = "status" in processError ? (processError as { status?: number }).status : 0;
    if (status === 403) return true;
    const msg = (typeof error === "string" ? error : "").toLowerCase();
    return (
      msg.includes("don't have access") ||
      msg.includes("access denied") ||
      msg.includes("no access") ||
      msg.includes("not authorized") ||
      msg.includes("forbidden")
    );
  }, [processError, error]);

  useEffect(() => {
    if (isAccessDenied) {
      navigate("/allprocesscumulativedashboard", { replace: true });
    }
  }, [isAccessDenied, navigate]);

  const toggleSidebar = () => setIsCollapsed((prev) => !prev);

  if (isAccessDenied) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] dark:bg-gray-950">
        <div className="inline-block h-8 w-8 animate-spin rounded-full border-2 border-[#2C71F6] border-t-transparent" />
      </div>
    );
  }

  const toggleNumbersSort = (key: NumbersSortKey) => {
    if (numbersSortKey === key) setNumbersSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setNumbersSortKey(key);
      setNumbersSortDir(key === "updated" ? "desc" : "asc");
    }
  };

  const toggleChecklistSort = (key: ChecklistSortKey) => {
    if (checklistSortKey === key) setChecklistSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setChecklistSortKey(key);
      setChecklistSortDir("asc");
    }
  };

  const SortIcon = ({ columnKey, currentKey, dir }: { columnKey: string; currentKey: string; dir: "asc" | "desc" }) => {
    if (columnKey !== currentKey) return <ChevronUp className="inline h-3.5 w-3.5 opacity-40" />;
    return dir === "asc" ? <ChevronUp className="inline h-3.5 w-3.5" /> : <ChevronDown className="inline h-3.5 w-3.5" />;
  };

  const process = dashboardData?.process;
  const kpi = dashboardData?.kpi_cards;

  const checklistRows = useMemo<ChecklistRow[]>(
    () =>
      (dashboardData?.checklist_cumulative || []).map((row) => ({
        id: row.id,
        question: row.question,
        yes: row.yes_count || 0,
        no: row.no_count || 0,
        partial: row.partial_count || 0,
        yesPct: row.yes_percentage || 0,
        isFatal: row.is_fatal,
      })),
    [dashboardData]
  );

  const filteredAndSortedChecklist = useMemo(() => {
    const q = checklistSearch.trim().toLowerCase();
    let arr = q
      ? checklistRows.filter((r) => r.question.toLowerCase().includes(q))
      : [...checklistRows];
    const mult = checklistSortDir === "asc" ? 1 : -1;
    arr.sort((a, b) => {
      let cmp = 0;
      if (checklistSortKey === "question") cmp = a.question.localeCompare(b.question, undefined, { sensitivity: "base" });
      else if (checklistSortKey === "yes") cmp = a.yes - b.yes;
      else if (checklistSortKey === "no") cmp = a.no - b.no;
      else if (checklistSortKey === "partial") cmp = a.partial - b.partial;
      else if (checklistSortKey === "yesPct") cmp = a.yesPct - b.yesPct;
      else cmp = (a.yesPct >= 70 ? "pass" : a.yesPct >= 40 ? "review" : "fail").localeCompare(b.yesPct >= 70 ? "pass" : b.yesPct >= 40 ? "review" : "fail");
      return mult * cmp;
    });
    return arr;
  }, [checklistRows, checklistSearch, checklistSortKey, checklistSortDir]);

  const pieData = useMemo(() => {
    const fromApi = dashboardData?.graph_data?.status_distribution_pie;
    if (!fromApi || fromApi.length === 0) return [];
    return fromApi.map((entry) => ({
      label: entry.label ?? entry.name ?? "Unknown",
      value: entry.value ?? 0,
      color: entry.color,
    }));
  }, [dashboardData]);

  const stats = dashboardData?.statistics;
  const batch = dashboardData?.batch_info;

  const getPieCount = (labels: string[]) => {
    if (!pieData.length) return 0;
    const set = new Set(labels.map((l) => l.toLowerCase()));
    const entry = pieData.find((e) => set.has((e.label || "").toLowerCase()));
    return entry?.value ?? 0;
  };

  const approvedCount = useMemo(() => {
    const fromStats = stats?.calls_approved;
    if (typeof fromStats === "number" && fromStats > 0) return fromStats;
    return getPieCount(["Approved", "Verified", "Completed"]);
  }, [stats, pieData]);

  const rejectedCount = useMemo(() => {
    const fromStats = stats?.calls_rejected;
    if (typeof fromStats === "number" && fromStats > 0) return fromStats;
    return getPieCount(["Rejected", "Failed"]);
  }, [stats, pieData]);

  const totalCalls = useMemo(() => {
    const fromStats = stats?.total_calls_analyzed;
    if (typeof fromStats === "number" && fromStats > 0) return fromStats;
    return pieData.reduce((s, e) => s + (e.value ?? 0), 0);
  }, [stats, pieData]);

  const approvalRate = useMemo(() => {
    const fromKpi = kpi?.overall_approval_rate;
    const fromStats = stats?.approval_rate;
    if (typeof fromKpi === "number" && fromKpi > 0) return fromKpi;
    if (typeof fromStats === "number" && fromStats > 0) return fromStats;
    if (totalCalls > 0) return (approvedCount / totalCalls) * 100;
    return fromKpi ?? fromStats ?? 0;
  }, [kpi, stats, totalCalls, approvedCount]);

  const rejectionRate = useMemo(() => {
    const fromKpi = kpi?.rejection_rate;
    const fromStats = stats?.rejection_rate;
    if (typeof fromKpi === "number" && fromKpi > 0) return fromKpi;
    if (typeof fromStats === "number" && fromStats > 0) return fromStats;
    if (totalCalls > 0) return (rejectedCount / totalCalls) * 100;
    return fromKpi ?? fromStats ?? 0;
  }, [kpi, stats, totalCalls, rejectedCount]);

  const qualityHistogramData = useMemo(() => {
    const fromApi = dashboardData?.graph_data?.quality_score_histogram;
    if (!fromApi || fromApi.length === 0) return [];
    return fromApi.map((e) => ({ name: e.range, count: e.count ?? 0, fill: e.color ?? "#2C71F6" }));
  }, [dashboardData]);

  const fatalComparisonData = useMemo(() => {
    const fromApi = dashboardData?.graph_data?.fatal_comparison_bar;
    if (!fromApi || fromApi.length === 0) return [];
    return fromApi.map((e) => ({
      name: e.category,
      rate: e.average_yes_rate ?? 0,
      count: e.count ?? 0,
      fill: e.color ?? "#2C71F6",
    }));
  }, [dashboardData]);

  const checklistYesRateData = useMemo(() => {
    const fromApi = dashboardData?.graph_data?.checklist_yes_rate_bar ?? dashboardData?.graph_data?.checklist_performance_bar;
    if (!fromApi || fromApi.length === 0) return [];
    return fromApi.slice(0, 10).map((e) => ({
      name: (e.question || "").slice(0, 18) + (e.question && e.question.length > 18 ? "…" : ""),
      fullName: e.question,
      pct: e.yes_percentage ?? 0,
      isFatal: e.is_fatal,
    }));
  }, [dashboardData]);

  const batchPeriodStr = useMemo(() => {
    const start = batch?.batch_period?.start;
    const end = batch?.batch_period?.end;
    if (!start && !end) return "";
    const s = formatDate(start);
    const e = formatDate(end);
    return s && e ? `${s} – ${e}` : s || e;
  }, [batch]);

  const sections = [
    {
      id: "overall",
      title: "Overall Call Quality Summary",
      body:
        typeof kpi?.overall_approval_rate === "number" ||
          typeof kpi?.rejection_rate === "number" ||
          typeof kpi?.average_quality_score === "number"
          ? `Overall approval rate is ${displayPercent(kpi?.overall_approval_rate, 1)}. Rejection rate is ${displayPercent(
            kpi?.rejection_rate,
            1
          )}. Average quality score is ${displayPercent(kpi?.average_quality_score, 1)}.`
          : "",
    },
    {
      id: "critical",
      title: "Critical Issues Identified",
      body:
        "Fatal checklist misses are the top priority. Calls with repeated No outcomes should be escalated for focused review.",
    },
    {
      id: "improvement",
      title: "Areas for Improvement",
      body:
        "Target partial/no-heavy checks with script reinforcement, QA calibration, and coaching around call opening and closure quality.",
    },
    {
      id: "strength",
      title: "Key Strengths",
      body:
        "High yes-percentage checks show consistent adherence in core verification and call quality flow.",
    },
  ];

  const toggleSection = (id: string) => {
    setOpenSections((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const toggleAllSections = () => {
    setOpenSections((prev) => (prev.length === sections.length ? [] : sections.map((s) => s.id)));
  };

  const handleExportPdf = async () => {
    const el = exportContentRef.current;
    if (!el) return;
    setExportingPdf(true);
    let sandbox: HTMLDivElement | null = null;
    const hasUnsupportedColorFn = (value: string) =>
      /(oklch|oklab|lab|lch|color)\(/i.test(value);
    try {
      const sourceWidth = Math.max(el.scrollWidth, Math.ceil(el.getBoundingClientRect().width));
      const clone = el.cloneNode(true) as HTMLElement;

      const copyComputedStyles = (sourceNode: Element, targetNode: Element) => {
        const sourceEl = sourceNode as HTMLElement;
        const targetEl = targetNode as HTMLElement;
        const computed = getComputedStyle(sourceEl);
        targetEl.removeAttribute("class");
        targetEl.removeAttribute("style");
        for (let i = 0; i < computed.length; i++) {
          const prop = computed[i];
          const value = computed.getPropertyValue(prop);
          if (!value) continue;
          if (prop.startsWith("--")) continue;
          if (hasUnsupportedColorFn(value)) continue;
          targetEl.style.setProperty(prop, value, computed.getPropertyPriority(prop));
        }
        ["fill", "stroke", "color", "stop-color", "flood-color", "lighting-color", "bgcolor"].forEach((attr) => {
          const attrValue = targetEl.getAttribute(attr);
          if (attrValue && hasUnsupportedColorFn(attrValue)) targetEl.setAttribute(attr, "#000000");
        });

        const sourceChildren = Array.from(sourceEl.children);
        const targetChildren = Array.from(targetEl.children);
        sourceChildren.forEach((child, idx) => {
          const targetChild = targetChildren[idx];
          if (targetChild) copyComputedStyles(child, targetChild);
        });
      };

      copyComputedStyles(el, clone);
      clone.style.width = `${sourceWidth}px`;

      sandbox = document.createElement("div");
      sandbox.style.position = "fixed";
      sandbox.style.left = "-100000px";
      sandbox.style.top = "0";
      sandbox.style.width = `${sourceWidth}px`;
      sandbox.style.background = "#ffffff";
      sandbox.style.zIndex = "-1";
      sandbox.appendChild(clone);
      document.body.appendChild(sandbox);

      const canvas = await html2canvas(clone, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: "#ffffff",
        width: clone.scrollWidth,
        height: clone.scrollHeight,
        scrollX: 0,
        scrollY: 0,
        onclone: (clonedDoc) => {
          clonedDoc.querySelectorAll("style, link[rel='stylesheet']").forEach((node) => node.remove());
          clonedDoc.querySelectorAll<HTMLElement>("*").forEach((node) => {
            const styleAttr = node.getAttribute("style");
            if (styleAttr && hasUnsupportedColorFn(styleAttr)) node.removeAttribute("style");
            ["fill", "stroke", "color", "stop-color", "flood-color", "lighting-color", "bgcolor"].forEach((attr) => {
              const v = node.getAttribute(attr);
              if (v && hasUnsupportedColorFn(v)) node.setAttribute(attr, "#000000");
            });
          });
          if (clonedDoc.body) clonedDoc.body.style.background = "#ffffff";
        },
      });

      const pdf = new jsPDF("p", "mm", "a4");
      const pageWidth = 210;
      const pageHeight = 297;
      const margin = 10;
      const contentWidth = pageWidth - 2 * margin;
      const contentHeight = pageHeight - 2 * margin;
      const pxPerMm = canvas.width / contentWidth;
      const pageHeightPx = Math.floor(contentHeight * pxPerMm);
      let renderedHeightPx = 0;
      let pageIndex = 0;

      while (renderedHeightPx < canvas.height) {
        const sliceHeightPx = Math.min(pageHeightPx, canvas.height - renderedHeightPx);
        const pageCanvas = document.createElement("canvas");
        pageCanvas.width = canvas.width;
        pageCanvas.height = sliceHeightPx;
        const ctx = pageCanvas.getContext("2d");
        if (!ctx) throw new Error("Failed to create export canvas context");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        ctx.drawImage(
          canvas,
          0,
          renderedHeightPx,
          canvas.width,
          sliceHeightPx,
          0,
          0,
          canvas.width,
          sliceHeightPx
        );

        const imgData = pageCanvas.toDataURL("image/png");
        const sliceHeightMm = sliceHeightPx / pxPerMm;
        if (pageIndex > 0) pdf.addPage();
        pdf.addImage(imgData, "PNG", margin, margin, contentWidth, sliceHeightMm, undefined, "FAST");
        renderedHeightPx += sliceHeightPx;
        pageIndex += 1;
      }

      const safeProcessName = (process?.name || "process")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      const fileName = `cumulative-dashboard-${safeProcessName || "process"}-${new Date().toISOString().slice(0, 10)}.pdf`;
      pdf.save(fileName);
    } catch (err) {
      console.error("PDF export error:", err);
    } finally {
      if (sandbox && sandbox.parentNode) sandbox.parentNode.removeChild(sandbox);
      setExportingPdf(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 dark:from-gray-950 dark:via-gray-900 dark:to-slate-900 overflow-x-hidden">
      <Sidebar isCollapsed={isCollapsed} toggleSidebar={toggleSidebar} />
      <div className={`flex-1 transition-all duration-300 ${isCollapsed ? "pl-0 md:pl-[72px]" : "pl-0 md:pl-[240px]"}`}>
        <Navbar toggleSidebar={toggleSidebar} />
        <main className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8">
          {/* Hero Header */}
          <div className="mb-8 rounded-2xl bg-gradient-to-br from-[#2C71F6] via-[#1d4ed8] to-[#1e3a8a] dark:from-[#2563eb] dark:via-[#1d4ed8] dark:to-[#1e3a8a] p-8 shadow-xl shadow-blue-500/15 dark:shadow-blue-900/20">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm">
                  <BarChart3 className="w-7 h-7 text-white" />
                </div>
                <div>
                  <h1 className="text-2xl sm:text-4xl font-bold text-white tracking-tight">
                    {process?.name || selectedProcessName || "Process dashboard"}
                  </h1>
                  {process?.description && (
                    <p className="mt-2 text-blue-100/90 text-sm max-w-xl">{process.description}</p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  onClick={() => navigate("/allprocesscumulativedashboard")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/30 bg-white/10 px-4 py-2 text-sm font-medium text-white hover:bg-white/20 transition-colors"
                >
                  <ArrowLeft size={16} /> Back
                </button>
                <button
                  onClick={() => refetch()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/30 bg-white/10 px-4 py-2 text-sm font-medium text-white hover:bg-white/20 transition-colors"
                >
                  <RefreshCw size={16} /> Refresh
                </button>
                <button
                  type="button"
                  onClick={handleExportPdf}
                  disabled={exportingPdf}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-50 disabled:opacity-60 transition-colors"
                >
                  <Download size={16} />
                  {exportingPdf ? "Exporting…" : "Export PDF"}
                </button>
              </div>
            </div>
          </div>

          {loading && (
            <div className="mb-6 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/30 px-4 py-3 text-sm text-indigo-800 dark:text-indigo-200">
              Loading process cumulative dashboard...
            </div>
          )}
          {error && (
            <div className="mb-6 rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-sm text-red-700 dark:text-red-300">{error}</div>
          )}

          <div ref={exportContentRef} className="space-y-6">
            {/* KPI Cards */}
            {!loading && !error && (kpi || stats) && (
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
                {totalCalls > 0 && (
                  <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-4 text-center shadow-sm">
                    <div className="text-2xl font-bold text-gray-900 dark:text-white">{displayNumber(totalCalls)}</div>
                    <div className="text-xs font-medium text-gray-500 dark:text-gray-400 mt-1">Total Calls</div>
                  </div>
                )}
                {typeof kpi?.average_quality_score === "number" && (
                  <div className="rounded-xl border border-[#2C71F6]/30 bg-[#2C71F6]/5 dark:bg-[#2C71F6]/10 p-4 text-center shadow-sm">
                    <div className="text-2xl font-bold text-[#2C71F6]">{displayPercent(kpi.average_quality_score, 1)}</div>
                    <div className="text-xs font-medium text-gray-500 dark:text-gray-400 mt-1">Avg Quality Score</div>
                  </div>
                )}
                {approvalRate > 0 && (
                  <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 p-4 text-center shadow-sm">
                    <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{displayPercent(approvalRate, 1)}</div>
                    <div className="text-xs font-medium text-gray-500 dark:text-gray-400 mt-1">Approval Rate</div>
                  </div>
                )}
                {rejectionRate > 0 && (
                  <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 p-4 text-center shadow-sm">
                    <div className="text-2xl font-bold text-red-600 dark:text-red-400">{displayPercent(rejectionRate, 1)}</div>
                    <div className="text-xs font-medium text-gray-500 dark:text-gray-400 mt-1">Rejection Rate</div>
                  </div>
                )}
                {approvedCount > 0 && (
                  <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 p-4 text-center shadow-sm">
                    <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{displayNumber(approvedCount)}</div>
                    <div className="text-xs font-medium text-gray-500 dark:text-gray-400 mt-1">Approved</div>
                  </div>
                )}
                {rejectedCount > 0 && (
                  <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 p-4 text-center shadow-sm">
                    <div className="text-2xl font-bold text-red-600 dark:text-red-400">{displayNumber(rejectedCount)}</div>
                    <div className="text-xs font-medium text-gray-500 dark:text-gray-400 mt-1">Rejected</div>
                  </div>
                )}
                {typeof stats?.conditional_review === "number" && (
                  <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 text-center shadow-sm">
                    <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">{displayNumber(stats.conditional_review)}</div>
                    <div className="text-xs font-medium text-gray-500 dark:text-gray-400 mt-1">Under Review</div>
                  </div>
                )}
                {typeof stats?.review_rate === "number" && (
                  <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-4 text-center shadow-sm">
                    <div className="text-2xl font-bold text-gray-900 dark:text-white">{displayPercent(stats.review_rate, 1)}</div>
                    <div className="text-xs font-medium text-gray-500 dark:text-gray-400 mt-1">Review Rate</div>
                  </div>
                )}
              </div>
            )}

            {/* Batch Info - Compact */}
            {!loading && !error && batch && (batchPeriodStr || batch.uploaded_at || batch.uploaded_by) && (
              <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/30 p-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                {batchPeriodStr && (
                  <div className="flex items-center gap-2">
                    <span className="text-gray-500 dark:text-gray-400 font-medium">Batch Period</span>
                    <span className="text-gray-900 dark:text-white font-semibold">{batchPeriodStr}</span>
                  </div>
                )}
                {batch.uploaded_at && (
                  <div className="flex items-center gap-2">
                    <span className="text-gray-500 dark:text-gray-400 font-medium">Uploaded</span>
                    <span className="text-gray-900 dark:text-white">{formatDateTime(batch.uploaded_at)}</span>
                  </div>
                )}
                {batch.uploaded_by && (
                  <div className="flex items-center gap-2">
                    <span className="text-gray-500 dark:text-gray-400 font-medium">By</span>
                    <span className="text-gray-900 dark:text-white">{batch.uploaded_by}</span>
                  </div>
                )}
              </div>
            )}

            {/* Charts Row */}
            {!loading && !error && (pieData.length > 0 || qualityHistogramData.length > 0 || fatalComparisonData.length > 0) && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {pieData.length > 0 && (
                  <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden p-5">
                    <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">Status Distribution</h3>
                    <div className="h-[200px]">
                      <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={1}>
                        <PieChart>
                          <Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={75} paddingAngle={2} dataKey="value" nameKey="label">
                            {pieData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color || CHART_COLORS[index % CHART_COLORS.length]} />
                            ))}
                          </Pie>
                          <RechartsTooltip formatter={(v: number) => [v, ""]} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                      {pieData.map((entry, idx) => (
                        <div key={`${entry.label}-${idx}`} className="inline-flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                          <span className="inline-block h-3 w-3 rounded-full flex-shrink-0" style={{ backgroundColor: entry.color || CHART_COLORS[idx % CHART_COLORS.length] }} />
                          <span>{entry.label}</span>
                          <span className="font-semibold text-gray-900 dark:text-white">{entry.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {qualityHistogramData.length > 0 && (
                  <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden p-5">
                    <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">Quality Score Distribution</h3>
                    <div className="h-[200px]">
                      <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={1}>
                        <BarChart data={qualityHistogramData} layout="vertical" margin={{ left: 0, right: 20 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" horizontal={false} />
                          <XAxis type="number" tick={{ fontSize: 10 }} />
                          <YAxis type="category" dataKey="name" width={55} tick={{ fontSize: 10 }} />
                          <RechartsTooltip formatter={(v: number) => [v, "Calls"]} />
                          <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                            {qualityHistogramData.map((entry, i) => (
                              <Cell key={i} fill={entry.fill} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}
                {fatalComparisonData.length > 0 && (
                  <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden p-5">
                    <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">Fatal vs Non-Fatal Yes Rate</h3>
                    <div className="h-[200px]">
                      <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={1}>
                        <BarChart data={fatalComparisonData} layout="vertical" margin={{ left: 0, right: 20 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" horizontal={false} />
                          <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10 }} />
                          <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 10 }} />
                          <RechartsTooltip formatter={(v: number) => [v ? `${v.toFixed(1)}%` : "-", "Avg Yes Rate"]} />
                          <Bar dataKey="rate" radius={[0, 4, 4, 0]}>
                            {fatalComparisonData.map((entry, i) => (
                              <Cell key={i} fill={entry.fill} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Checklist Yes Rate Bar Chart */}
            {!loading && !error && checklistYesRateData.length > 0 && (
              <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden p-5">
                <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">Checklist Yes Rate (Top 10)</h3>
                <div className="h-[280px]">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={1}>
                    <BarChart data={checklistYesRateData} layout="vertical" margin={{ left: 0, right: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" horizontal={false} />
                      <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10 }} />
                      <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 10 }} />
                      <RechartsTooltip formatter={(v: number, _: unknown, props: { payload?: { fullName?: string; isFatal?: boolean } }) => [
                        v ? `${v.toFixed(1)}%` : "-",
                        props?.payload?.fullName || "",
                      ]} />
                      <Bar dataKey="pct" radius={[0, 4, 4, 0]}>
                        {checklistYesRateData.map((entry, i) => (
                          <Cell key={i} fill={entry.isFatal ? "#ef4444" : "#2C71F6"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Unique Numbers - Table with Search & Sort */}
            <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-gray-900 dark:text-white">Unique Numbers</h2>
                  {process?.name && <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{process.name}</p>}
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search by phone number..."
                    value={phoneSearch}
                    onChange={(e) => setPhoneSearch(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 pl-9 pr-3 py-2 text-sm text-gray-900 dark:text-white placeholder-gray-500 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
                      <th className="px-5 py-3 text-left font-semibold text-gray-700 dark:text-gray-300">#</th>
                      <th className="px-5 py-3 text-left font-semibold text-gray-700 dark:text-gray-300">
                        <button onClick={() => toggleNumbersSort("phone")} className="inline-flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400">
                          Phone Number <SortIcon columnKey="phone" currentKey={numbersSortKey} dir={numbersSortDir} />
                        </button>
                      </th>
                      <th className="px-5 py-3 text-left font-semibold text-gray-700 dark:text-gray-300">
                        <button onClick={() => toggleNumbersSort("status")} className="inline-flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400">
                          Result Status <SortIcon columnKey="status" currentKey={numbersSortKey} dir={numbersSortDir} />
                        </button>
                      </th>
                      <th className="px-5 py-3 text-left font-semibold text-gray-700 dark:text-gray-300">
                        <button onClick={() => toggleNumbersSort("count")} className="inline-flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400">
                          Cumulative Count <SortIcon columnKey="count" currentKey={numbersSortKey} dir={numbersSortDir} />
                        </button>
                      </th>
                      <th className="px-5 py-3 text-left font-semibold text-gray-700 dark:text-gray-300">
                        <button onClick={() => toggleNumbersSort("updated")} className="inline-flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400">
                          Last Updated <SortIcon columnKey="updated" currentKey={numbersSortKey} dir={numbersSortDir} />
                        </button>
                      </th>
                      <th className="px-5 py-3 text-right font-semibold text-gray-700 dark:text-gray-300">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAndSortedNumbers.map((item, idx) => (
                      <tr key={item.phone} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50">
                        <td className="px-5 py-3 text-gray-600 dark:text-gray-400">{idx + 1}</td>
                        <td className="px-5 py-3">
                          <button
                            onClick={() =>
                              navigate("/singlephonecumulativedashboard", {
                                state: {
                                  phoneNumber: String(item.phone || "").replace(/\D/g, ""),
                                  processId: process?.id,
                                },
                              })
                            }
                            className="font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                          >
                            {item.phone}
                          </button>
                        </td>
                        <td className="px-5 py-3">
                          <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusBadgeClass(item.status)}`}>
                            {item.status}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-gray-700 dark:text-gray-300">{item.count}</td>
                        <td className="px-5 py-3 text-gray-600 dark:text-gray-400">{item.updated}</td>
                        <td className="px-5 py-3 text-right">
                          <button
                            onClick={() =>
                              navigate("/singlephonecumulativedashboard", {
                                state: {
                                  phoneNumber: String(item.phone || "").replace(/\D/g, ""),
                                  processId: process?.id,
                                },
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
                          >
                            Open <ChevronRight size={12} />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {!filteredAndSortedNumbers.length && (
                      <tr>
                        <td colSpan={6} className="px-5 py-8 text-center text-gray-500 dark:text-gray-400">
                          {phoneSearch.trim() ? "No matching phone numbers." : "No unique numbers available for this process."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Checklist Table with Search & Sort */}
            <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <h2 className="text-base font-semibold text-gray-900 dark:text-white">Cumulative Checklist Summary</h2>
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search checklist items..."
                    value={checklistSearch}
                    onChange={(e) => setChecklistSearch(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 pl-9 pr-3 py-2 text-sm text-gray-900 dark:text-white placeholder-gray-500 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
                      <th className="px-5 py-3 text-left font-semibold text-gray-700 dark:text-gray-300">
                        <button onClick={() => toggleChecklistSort("question")} className="inline-flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400">
                          Checklist Item <SortIcon columnKey="question" currentKey={checklistSortKey} dir={checklistSortDir} />
                        </button>
                      </th>
                      <th className="px-5 py-3 text-center font-semibold text-gray-700 dark:text-gray-300">
                        <button onClick={() => toggleChecklistSort("yes")} className="inline-flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400">
                          Yes <SortIcon columnKey="yes" currentKey={checklistSortKey} dir={checklistSortDir} />
                        </button>
                      </th>
                      <th className="px-5 py-3 text-center font-semibold text-gray-700 dark:text-gray-300">
                        <button onClick={() => toggleChecklistSort("no")} className="inline-flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400">
                          No <SortIcon columnKey="no" currentKey={checklistSortKey} dir={checklistSortDir} />
                        </button>
                      </th>
                      <th className="px-5 py-3 text-center font-semibold text-gray-700 dark:text-gray-300">
                        <button onClick={() => toggleChecklistSort("partial")} className="inline-flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400">
                          Partial <SortIcon columnKey="partial" currentKey={checklistSortKey} dir={checklistSortDir} />
                        </button>
                      </th>
                      <th className="px-5 py-3 text-center font-semibold text-gray-700 dark:text-gray-300">
                        <button onClick={() => toggleChecklistSort("yesPct")} className="inline-flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400">
                          Yes % <SortIcon columnKey="yesPct" currentKey={checklistSortKey} dir={checklistSortDir} />
                        </button>
                      </th>
                      <th className="px-5 py-3 text-center font-semibold text-gray-700 dark:text-gray-300">
                        <button onClick={() => toggleChecklistSort("status")} className="inline-flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400">
                          Status <SortIcon columnKey="status" currentKey={checklistSortKey} dir={checklistSortDir} />
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAndSortedChecklist.map((row) => (
                      <tr key={row.id} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50">
                        <td className="px-5 py-3 text-gray-700 dark:text-gray-300">
                          {row.question} {row.isFatal && <span className="text-red-600 dark:text-red-400 font-medium">[FATAL]</span>}
                        </td>
                        <td className="px-5 py-3 text-center text-gray-700 dark:text-gray-300">{row.yes}</td>
                        <td className="px-5 py-3 text-center text-gray-700 dark:text-gray-300">{row.no}</td>
                        <td className="px-5 py-3 text-center text-gray-700 dark:text-gray-300">{row.partial}</td>
                        <td className="px-5 py-3 text-center font-medium text-gray-900 dark:text-white">{row.yesPct.toFixed(1)}%</td>
                        <td className="px-5 py-3 text-center">
                          <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${row.yesPct >= 70 ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400" : row.yesPct >= 40 ? "border-amber-200 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400" : "border-red-200 bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400"}`}>
                            {row.yesPct >= 70 ? "PASS" : row.yesPct >= 40 ? "REVIEW" : "FAIL"}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {!filteredAndSortedChecklist.length && (
                      <tr>
                        <td colSpan={6} className="px-5 py-8 text-center text-gray-500 dark:text-gray-400">
                          {checklistSearch.trim() ? "No matching checklist items." : "No checklist data found."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Analysis Summary Sections */}
            <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 flex items-center justify-between">
                <h2 className="text-base font-semibold text-gray-900 dark:text-white">Cumulative Analysis Summary</h2>
                <button onClick={toggleAllSections} className="rounded-lg border border-gray-300 dark:border-gray-600 px-3 py-1.5 text-xs font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700">
                  {openSections.length === sections.length ? "Collapse all" : "Expand all"}
                </button>
              </div>
              <div className="divide-y divide-gray-200 dark:divide-gray-700">
                {sections.map((s) => (
                  <div key={s.id} className="border-0">
                    <button onClick={() => toggleSection(s.id)} className="flex w-full items-center justify-between px-5 py-4 text-left hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                      <span className="text-sm font-medium text-gray-900 dark:text-white">{s.title}</span>
                      <ChevronDown size={18} className={`text-gray-500 dark:text-gray-400 transition-transform flex-shrink-0 ${openSections.includes(s.id) ? "rotate-180" : ""}`} />
                    </button>
                    {openSections.includes(s.id) && (
                      <div className="px-5 pb-4 pt-0 text-sm text-gray-600 dark:text-gray-400">{s.body || "—"}</div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default Singleprocesscumulativedashboard;
