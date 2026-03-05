import { useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Download, Phone, RefreshCw, Search } from "lucide-react";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import Navbar from "../../components/Navbar";
import Sidebar from "../../components/Sidebar";
import { useGetCumulativePhoneQuery } from "../../store/apiSlice";
import { getErrorMessage } from "../../store/errorUtils";

type FileStatus = "Verified" | "Rejected" | "Under Review";

interface ApiFile {
  file_uuid: string;
  filename: string;
  original_filename?: string | null;
  original_name?: string | null;
  call_no: number | null;
  uploaded_by: string;
  uploaded_at: string | null;
  file_size: number;
  status: string;
  final_status: string | null;
  quality_score: number | null;
  checklist_score: string | null;
  checklist_items?: Array<{
    id: string;
    question: string;
    answer: string;
    is_fatal: boolean;
  }>;
}

interface FileData {
  fileUuid: string;
  filename: string;
  callNo: number | null;
  status: FileStatus;
  uploadedBy: string | null;
  uploadedAt: string | null;
  fileSize: number;
  qualityScore: number | null;
  checklistScore: string | null;
}

interface ChecklistRow {
  id: string;
  question: string;
  isFatal: boolean;
  finalAnswer: string;
  answersByFileKey: Record<string, string>;
}

interface ChecklistAnswerColumn {
  key: string;
  callNo: number | null;
  filename: string;
}

interface CumulativePhoneResponse {
  phone_number?: string;
  process_id?: number | null;
  process_name?: string | null;
  total_calls?: number;
  last_updated_at?: string;
  cumulative_score?: number | null;
  overall_status?: string;
  total_files?: number;
  approved_files?: number;
  rejected_files?: number;
  under_review_files?: number;
  total_file_size?: number;
  total_duration?: string;
  unique_uploaders?: number;
  analysis_period?: {
    start?: string | null;
    end?: string | null;
  };
  files?: ApiFile[];
  cumulative_checklist?: Array<{
    id: string;
    question: string;
    is_fatal: boolean;
    final_answer: string;
    file_answers: Array<{
      file_id: number;
      file_uuid: string | null;
      filename: string;
      call_no: number | null;
      answer: string;
    }>;
  }>;
  graph_data?: {
    file_status_pie: Array<{ label: string; value: number }>;
    quality_score_trend: Array<{ label: string; value: number }>;
    checklist_comparison_bar: Array<{ label: string; value: number }>;
    cumulative_score_progress: Array<{ label: string; value: number }>;
  };
}

const toDisplayStatus = (status: string): FileStatus => {
  const normalized = (status || "").toUpperCase();
  if (normalized === "VERIFIED" || normalized === "APPROVED" || normalized === "COMPLETED") {
    return "Verified";
  }
  if (normalized === "REJECTED" || normalized === "FAILED") return "Rejected";
  return "Under Review";
};

const normalizeFileKeyPart = (value: string | null | undefined) => (value || "").trim().toLowerCase();
const normalizeUuid = (value: string | null | undefined) => (value || "").trim().toLowerCase();

const buildFileKey = (params: {
  fileUuid?: string | null;
  fileId?: number | null;
  callNo?: number | null;
  filename?: string | null;
}) => {
  const normalizedUuid = normalizeUuid(params.fileUuid);
  if (normalizedUuid) return normalizedUuid;

  const callNo = params.callNo ?? "na";
  const filename = normalizeFileKeyPart(params.filename);
  const fileId = params.fileId ?? "na";
  return `call:${callNo}|name:${filename}|id:${fileId}`;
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

const formatBytes = (bytes: number) => {
  if (!bytes || Number.isNaN(bytes)) return "0 B";
  const sizes = ["B", "KB", "MB", "GB"];
  let i = 0;
  let num = bytes;
  while (num >= 1024 && i < sizes.length - 1) {
    num /= 1024;
    i += 1;
  }
  return `${num.toFixed(i === 0 ? 0 : 1)} ${sizes[i]}`;
};

const valueBadgeClass = (value: string) => {
  const normalized = (value || "").toLowerCase();
  if (normalized === "yes") return "border-emerald-200 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400";
  if (normalized === "no") return "border-red-200 bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400";
  if (normalized.includes("partial")) return "border-amber-200 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400";
  return "border-gray-200 bg-gray-50 text-gray-700 dark:bg-gray-800 dark:text-gray-400";
};

const getStatusStyle = (status: FileStatus) => {
  switch (status) {
    case "Verified":
      return { bg: "bg-emerald-50 dark:bg-emerald-950/30", text: "text-emerald-700 dark:text-emerald-400", border: "border-emerald-200 dark:border-emerald-800" };
    case "Rejected":
      return { bg: "bg-red-50 dark:bg-red-950/30", text: "text-red-700 dark:text-red-400", border: "border-red-200 dark:border-red-800" };
    default:
      return { bg: "bg-amber-50 dark:bg-amber-950/30", text: "text-amber-700 dark:text-amber-400", border: "border-amber-200 dark:border-amber-800" };
  }
};

const toQualityResultStatus = (status: FileStatus): "Approve" | "Rework" =>
  status === "Verified" ? "Approve" : "Rework";

const toOverallStatusDisplay = (status: string | null | undefined): string => {
  const s = (status || "").trim().toLowerCase();
  if (!s) return "—";
  if (s === "approve" || s === "approved" || s === "verified" || s === "complete" || s === "completed") return "Approve";
  if (s === "rework" || s === "rejected" || s === "failed" || s === "under_review" || s === "under review") return "Rework";
  return s.charAt(0).toUpperCase() + s.slice(1);
};

const Singlephonecumulativedashboard = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const [isCollapsed, setIsCollapsed] = useState(false);
  const [fileSearch, setFileSearch] = useState("");
  const [checklistSearch, setChecklistSearch] = useState("");
  const [exportingPdf, setExportingPdf] = useState(false);
  const exportContentRef = useRef<HTMLDivElement>(null);

  const toggleSidebar = () => setIsCollapsed((prev) => !prev);

  const resolvedPhoneNumber =
    (location.state?.phoneNumber as string | undefined)?.replace(/\D/g, "") || "";
  const resolvedProcessId = (location.state?.processId as number | undefined) || null;


  const { data: payload, isLoading: queryLoading, error: queryError, refetch } = useGetCumulativePhoneQuery(
    { phone: resolvedPhoneNumber, process_id: resolvedProcessId ?? undefined },
    { skip: !resolvedPhoneNumber }
  );

  const apiData = payload as CumulativePhoneResponse | null;
  const loading = queryLoading;
  const error = !resolvedPhoneNumber
    ? "Phone number is missing."
    : queryError
      ? getErrorMessage(queryError, "Failed to load cumulative phone analysis.")
      : "";

  const orderedApiFiles = useMemo(() => [...(apiData?.files || [])], [apiData]);

  const files = useMemo(
    () =>
      orderedApiFiles.map((file) => ({
        fileUuid: file.file_uuid,
        filename: file.original_filename || file.original_name || file.filename,
        callNo: file.call_no,
        status: toDisplayStatus(file.final_status || file.status),
        uploadedBy: file.uploaded_by || null,
        uploadedAt: file.uploaded_at || null,
        fileSize: file.file_size || 0,
        qualityScore: file.quality_score ?? null,
        checklistScore: file.checklist_score ?? null,
      })),
    [orderedApiFiles]
  );

  const checklistAnswerColumns = useMemo(
    () =>
      orderedApiFiles.map((file) => ({
        key: buildFileKey({ fileUuid: file.file_uuid, callNo: file.call_no, filename: file.filename }),
        callNo: file.call_no,
        filename: file.original_filename || file.original_name || file.filename || "",
      })),
    [orderedApiFiles]
  );

  const filteredFiles = useMemo(() => {
    const q = fileSearch.trim().toLowerCase();
    if (!q) return files;
    return files.filter(
      (f) =>
        (f.filename || "").toLowerCase().includes(q) ||
        (f.uploadedBy || "").toLowerCase().includes(q)
    );
  }, [files, fileSearch]);

  const checklistData = useMemo(() => {
    const fileKeyByCallNo = new Map<number, string>();
    const columnKeySet = new Set<string>();
    const fileChecklistAnswersByQuestionId = new Map<string, Record<string, string>>();

    checklistAnswerColumns.forEach((col) => {
      columnKeySet.add(col.key);
      if (typeof col.callNo === "number" && !fileKeyByCallNo.has(col.callNo)) {
        fileKeyByCallNo.set(col.callNo, col.key);
      }
    });

    orderedApiFiles.forEach((file) => {
      const fileKey = buildFileKey({ fileUuid: file.file_uuid, callNo: file.call_no, filename: file.filename });
      (file.checklist_items || []).forEach((item) => {
        const questionId = (item.id || "").trim();
        if (!questionId) return;
        if (!fileChecklistAnswersByQuestionId.has(questionId)) {
          fileChecklistAnswersByQuestionId.set(questionId, {});
        }
        fileChecklistAnswersByQuestionId.get(questionId)![fileKey] = item.answer || "";
      });
    });

    return (apiData?.cumulative_checklist || []).map((item) => {
      const answersFromFileAnswers = (item.file_answers || []).reduce<Record<string, string>>((acc, fa) => {
        const directKey = buildFileKey({
          fileUuid: fa.file_uuid,
          fileId: fa.file_id,
          callNo: fa.call_no,
          filename: fa.filename,
        });
        const mappedFromCallNo = typeof fa.call_no === "number" ? fileKeyByCallNo.get(fa.call_no) : undefined;
        const resolvedKey = columnKeySet.has(directKey) ? directKey : mappedFromCallNo || directKey;
        acc[resolvedKey] = fa.answer || "";
        return acc;
      }, {});
      const answersFromFileChecklist = fileChecklistAnswersByQuestionId.get(item.id) || {};
      return {
        id: item.id,
        question: item.question,
        isFatal: item.is_fatal,
        finalAnswer: item.final_answer || "",
        answersByFileKey: { ...answersFromFileAnswers, ...answersFromFileChecklist },
      };
    });
  }, [apiData, orderedApiFiles, checklistAnswerColumns]);

  const filteredChecklist = useMemo(() => {
    const q = checklistSearch.trim().toLowerCase();
    if (!q) return checklistData;
    return checklistData.filter((r) => r.question.toLowerCase().includes(q));
  }, [checklistData, checklistSearch]);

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

      const safePhone = (apiData?.phone_number || resolvedPhoneNumber || "phone").replace(/\D+/g, "");
      const fileName = `phone-cumulative-dashboard-${safePhone || "phone"}-${new Date().toISOString().slice(0, 10)}.pdf`;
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
          {/* Hero Header - Phone number big + cumulative overall status */}
          <div className="mb-8 rounded-2xl bg-gradient-to-br from-[#2C71F6] via-[#1d4ed8] to-[#1e3a8a] dark:from-[#2563eb] dark:via-[#1d4ed8] dark:to-[#1e3a8a] p-8 shadow-xl shadow-blue-500/15 dark:shadow-blue-900/20">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
              <div className="flex items-center gap-6">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm">
                  <Phone className="w-8 h-8 text-white" />
                </div>
                <div>
                  <p className="text-4xl sm:text-5xl font-bold text-white tracking-tight">
                    {apiData?.phone_number || resolvedPhoneNumber ? `+91 ${apiData?.phone_number || resolvedPhoneNumber}` : "Phone number"}
                  </p>
                  {apiData?.process_name && <p className="mt-2 text-indigo-200/90 text-sm">{apiData.process_name}</p>}
                </div>
                <div className="ml-4 sm:ml-6">
                  <span className="text-xs font-semibold text-indigo-200 uppercase tracking-wider">Cumulative Result</span>
                  <p className={`mt-1 text-2xl sm:text-3xl font-bold ${toOverallStatusDisplay(apiData?.overall_status) === "Approve" ? "text-emerald-300" : "text-amber-300"}`}>
                    {toOverallStatusDisplay(apiData?.overall_status)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  onClick={() => navigate("/singleprocesscumulativedashboard", { state: { processId: apiData?.process_id } })}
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
                  <Download size={16} /> {exportingPdf ? "Exporting..." : "Export PDF"}
                </button>
              </div>
            </div>
          </div>

          {loading && (
            <div className="mb-6 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/30 px-4 py-3 text-sm text-indigo-800 dark:text-indigo-200">
              Loading cumulative phone dashboard...
            </div>
          )}
          {error && (
            <div className="mb-6 rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-sm text-red-700 dark:text-red-300">{error}</div>
          )}

          <div ref={exportContentRef} className="space-y-6">
            {/* Files - Card Grid */}
            <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-lg shadow-gray-200/50 dark:shadow-none overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <h3 className="text-base font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                  <CheckCircle2 size={18} /> Files ({filteredFiles.length})
                </h3>
                <div className="relative w-full sm:w-56">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search files..."
                    value={fileSearch}
                    onChange={(e) => setFileSearch(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 pl-9 pr-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredFiles.map((file, i) => {
                  const style = getStatusStyle(file.status);
                  const qualityResult = toQualityResultStatus(file.status);
                  const score = file.qualityScore ?? 0;
                  const scoreColor = score >= 85 ? "text-emerald-600 dark:text-emerald-400" : score >= 70 ? "text-amber-600 dark:text-amber-400" : "text-red-600 dark:text-red-400";
                  const resultStyle = qualityResult === "Approve" ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400" : "border-amber-200 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400";
                  return (
                    <div
                      key={file.fileUuid || i}
                      className={`rounded-xl border-2 overflow-hidden transition-all hover:shadow-md ${style.border} bg-white dark:bg-gray-900`}
                    >
                      <div className="px-4 py-3 bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700">
                        <p className="font-medium text-sm text-gray-900 dark:text-white break-all font-mono" title={file.filename}>{file.filename || "—"}</p>
                      </div>
                      <div className="p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-gray-500 dark:text-gray-400">Quality Result</span>
                          <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${resultStyle}`}>{qualityResult}</span>
                        </div>
                        <div className="rounded-lg bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 p-3">
                          <span className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">Cumulative Result</span>
                          <p className={`mt-1 text-xl font-bold ${scoreColor}`}>{file.qualityScore != null ? `${file.qualityScore}%` : "—"}</p>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-gray-500 dark:text-gray-400">Uploaded</span>
                          <span className="font-medium text-gray-700 dark:text-gray-300">{file.uploadedAt ? formatDateTime(file.uploadedAt) : "—"}</span>
                        </div>
                        {file.uploadedBy && (
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-gray-500 dark:text-gray-400">By</span>
                            <span className="font-medium text-gray-700 dark:text-gray-300 truncate max-w-[140px]" title={file.uploadedBy}>{file.uploadedBy}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                {!filteredFiles.length && (
                  <div className="col-span-full rounded-xl border border-dashed border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-800/50 p-8 text-center text-sm text-gray-500 dark:text-gray-400">
                    {fileSearch.trim() ? "No matching files." : "No files."}
                  </div>
                )}
              </div>
            </div>

            {/* Checklist Table with Search */}
            <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                  Quality Checklist Comparison ({checklistAnswerColumns.length} Files)
                </h2>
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
                <table className="min-w-[860px] w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
                      <th className="px-5 py-3 text-left font-semibold text-gray-700 dark:text-gray-300">Question</th>
                      {checklistAnswerColumns.map((col) => (
                        <th key={col.key} className="px-5 py-3 text-left font-semibold text-gray-700 dark:text-gray-300" title={col.filename}>
                          {typeof col.callNo === "number" ? `Call ${col.callNo}` : col.filename || "Call"}
                        </th>
                      ))}
                      <th className="px-5 py-3 text-center font-semibold text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 border-l-2 border-indigo-200 dark:border-indigo-800">
                        Cumulative Result
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredChecklist.map((row) => (
                      <tr key={row.id} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50">
                        <td className="px-5 py-3 text-gray-700 dark:text-gray-300">
                          {row.question} {row.isFatal ? <span className="text-red-600 dark:text-red-400 font-medium">[FATAL]</span> : ""}
                        </td>
                        {checklistAnswerColumns.map((col) => {
                          const ans = row.answersByFileKey[col.key] || "";
                          return (
                            <td key={`${row.id}-${col.key}`} className="px-5 py-3">
                              {ans && (
                                <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${valueBadgeClass(ans)}`}>
                                  {ans}
                                </span>
                              )}
                            </td>
                          );
                        })}
                        <td className="px-5 py-3 text-center bg-indigo-50/50 dark:bg-indigo-950/20 border-l-2 border-indigo-200 dark:border-indigo-800">
                          {row.finalAnswer && (
                            <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold ${valueBadgeClass(row.finalAnswer)}`}>
                              {row.finalAnswer}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {!filteredChecklist.length && (
                      <tr>
                        <td colSpan={checklistAnswerColumns.length + 2} className="px-5 py-8 text-center text-gray-500 dark:text-gray-400">
                          {checklistSearch.trim() ? "No matching checklist items." : "No checklist rows found."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        </main>
      </div>
    </div>
  );
};

export default Singlephonecumulativedashboard;
