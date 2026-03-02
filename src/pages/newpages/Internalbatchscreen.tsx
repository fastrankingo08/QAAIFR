import { useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ChevronDown, ChevronUp, Package, Search } from "lucide-react";
import Navbar from "../../components/Navbar";
import Sidebar from "../../components/Sidebar";
import { useGetBatchByUuidQuery } from "../../store/apiSlice";
import { getErrorMessage } from "../../store/errorUtils";

type FileStatus = "processed" | "processing" | "failed" | "pending";
type BatchStatus = "processing" | "completed" | "failed" | "pending";

interface BatchFile {
  id: string;
  fileId?: number | null;
  batchUuid: string;
  name: string;
  status: FileStatus;
  createdAt: string;
  completedAt: string | null;
  duration: string | null;
  uploadedBy?: string | null;
}

interface BatchData {
  batchId: string;
  batchNumber: string;
  createdAt: string;
  status: BatchStatus;
  totalFiles: number;
  processed: number;
  processing: number;
  failed: number;
  processName: string;
  uploadedBy?: string | null;
  uploadedAt?: string | null;
  files: BatchFile[];
}

interface BatchDetailApiResponse {
  public_uuid: string;
  name: string;
  status: string;
  total_files: number;
  process_name: string;
  created_at: string;
  creator_name?: string;
  creator_email?: string;
  uploaded_by?: string;
  uploaded_at?: string;
  files_by_status?: { pending?: number; processing?: number; completed?: number; failed?: number };
  files: Array<{
    id?: number;
    file_id?: number;
    public_uuid: string;
    filename: string;
    original_filename?: string;
    original_name?: string;
    status: string;
    created_at: string;
    completed_at?: string;
    uploaded_by?: string;
  }>;
}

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

const mapBatchStatus = (status: string): BatchStatus => {
  const normalized = (status || "").toLowerCase();
  if (normalized === "completed") return "completed";
  if (normalized === "failed") return "failed";
  if (normalized === "pending") return "pending";
  return "processing";
};

const mapFileStatus = (status: string): FileStatus => {
  const normalized = (status || "").toLowerCase();
  if (normalized === "completed") return "processed";
  if (normalized === "processing" || normalized === "in_progress") return "processing";
  if (normalized === "failed") return "failed";
  return "pending";
};

const statusBadgeClass = (status: FileStatus | BatchStatus) => {
  switch (status) {
    case "processed":
    case "completed":
      return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800";
    case "processing":
      return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800";
    case "failed":
      return "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-400 dark:border-red-800";
    default:
      return "bg-gray-50 text-gray-600 border-gray-200 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700";
  }
};

const Internalbatchscreen = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { batchUuid: paramBatchUuid } = useParams();

  const [isCollapsed, setIsCollapsed] = useState(false);
  const [fileSearch, setFileSearch] = useState("");
  const [sortKey, setSortKey] = useState<"name" | "status">("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const toggleSidebar = () => setIsCollapsed((prev) => !prev);

  // Resolve the single batch UUID from URL or state
  const resolvedBatchUuid = useMemo(() => {
    if (paramBatchUuid) return paramBatchUuid.trim();
    if (location.state?.batchUuid) return String(location.state.batchUuid).trim();
    const queryId = new URLSearchParams(location.search).get("batch_uuid");
    if (queryId) return queryId.trim();
    return "";
  }, [paramBatchUuid, location]);

  const { data: batchRaw, isLoading: queryLoading, error: queryError } = useGetBatchByUuidQuery(
    resolvedBatchUuid,
    { skip: !resolvedBatchUuid }
  );

  const batchData = useMemo(() => {
    if (!batchRaw || !resolvedBatchUuid) return null;
    const batch = batchRaw as BatchDetailApiResponse;
    const files: BatchFile[] = (batch.files || []).map((f) => ({
      id: f.public_uuid || `${batch.public_uuid}-${f.filename}-${f.created_at}`,
      fileId: f.id ?? f.file_id ?? null,
      batchUuid: batch.public_uuid,
      name: f.original_filename || f.original_name || f.filename || "-",
      status: mapFileStatus(f.status),
      createdAt: f.created_at,
      completedAt: f.completed_at || null,
      duration: null,
      uploadedBy: f.uploaded_by || null,
    }));

    return {
      batchId: batch.public_uuid,
      batchNumber: batch.name || batch.public_uuid.slice(0, 8),
      createdAt: batch.created_at,
      status: mapBatchStatus(batch.status),
      totalFiles: batch.total_files || files.length,
      processed: files.filter((f) => f.status === "processed").length,
      processing: files.filter((f) => f.status === "processing").length,
      failed: files.filter((f) => f.status === "failed").length,
      processName: batch.process_name || "",
      uploadedBy: batch.creator_name || batch.uploaded_by || null,
      uploadedAt: batch.uploaded_at || batch.created_at || null,
      files,
    };
  }, [batchRaw, resolvedBatchUuid]);

  const loading = queryLoading;
  const error = !resolvedBatchUuid
    ? "No batch ID provided."
    : queryError
      ? getErrorMessage(queryError, "Failed to load batch details.")
      : "";

  const filteredAndSortedFiles = useMemo(() => {
    if (!batchData?.files) return [];
    const q = fileSearch.trim().toLowerCase();
    let arr = q ? batchData.files.filter((f) => f.name.toLowerCase().includes(q)) : [...batchData.files];
    const mult = sortDir === "asc" ? 1 : -1;
    arr.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "name") cmp = (a.name || "").localeCompare(b.name || "", undefined, { sensitivity: "base" });
      else cmp = a.status.localeCompare(b.status, undefined, { sensitivity: "base" });
      return mult * cmp;
    });
    return arr;
  }, [batchData?.files, fileSearch, sortKey, sortDir]);

  const toggleSort = (key: typeof sortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const SortIcon = ({ colKey }: { colKey: "name" | "status" }) =>
    sortKey !== colKey ? (
      <ChevronUp className="inline h-3.5 w-3.5 opacity-40" />
    ) : sortDir === "asc" ? (
      <ChevronUp className="inline h-3.5 w-3.5" />
    ) : (
      <ChevronDown className="inline h-3.5 w-3.5" />
    );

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
                  <Package className="w-7 h-7 text-white" />
                </div>
                <div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Batch Details</h1>
                  <p className="mt-1 text-indigo-100 text-sm">
                    {batchData ? `#${batchData.batchNumber}${batchData.processName ? ` • ${batchData.processName}` : ""}` : "Loading..."}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  onClick={() => navigate("/batches")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/30 bg-white/10 px-4 py-2 text-sm font-medium text-white hover:bg-white/20 transition-colors"
                >
                  <ArrowLeft size={16} /> Back
                </button>
                <button
                  onClick={() => navigate("/allprocesscumulativedashboard")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/30 bg-white/10 px-4 py-2 text-sm font-medium text-white hover:bg-white/20 transition-colors"
                >
                  Cumulative
                </button>
              </div>
            </div>
          </div>

          {loading && (
            <div className="mb-6 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/30 px-4 py-3 text-sm text-indigo-800 dark:text-indigo-200">
              Loading batch details...
            </div>
          )}
          {error && (
            <div className="mb-6 rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-sm text-red-700 dark:text-red-300">{error}</div>
          )}

          {!loading && batchData && (
            <>
              {/* Batch Info & Metrics */}
              <div className="mb-6 rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
                  <h2 className="text-base font-semibold text-gray-900 dark:text-white">Batch Information</h2>
                </div>
                <div className="p-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/30 p-4">
                      <div className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Uploaded By</div>
                      <div className="mt-1 text-sm font-semibold text-gray-900 dark:text-white">{batchData.uploadedBy || "—"}</div>
                    </div>
                    <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/30 p-4">
                      <div className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Uploaded At</div>
                      <div className="mt-1 text-sm font-semibold text-gray-900 dark:text-white">{formatDateTime(batchData.uploadedAt) || "—"}</div>
                    </div>
                    <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/30 p-4">
                      <div className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Process</div>
                      <div className="mt-1 text-sm font-semibold text-gray-900 dark:text-white">{batchData.processName || "—"}</div>
                    </div>
                    <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/30 p-4">
                      <div className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</div>
                      <div className="mt-1">
                        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(batchData.status)}`}>{batchData.status.toUpperCase()}</span>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <MetricCard label="Total Files" value={batchData.totalFiles} />
                    <MetricCard label="Processed" value={batchData.processed} tone="success" />
                    <MetricCard label="Processing" value={batchData.processing} tone="warning" />
                    <MetricCard label="Failed" value={batchData.failed} tone="danger" />
                  </div>
                </div>
              </div>

              {/* Files Table with Search & Sort */}
              <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <h2 className="text-base font-semibold text-gray-900 dark:text-white">Files ({filteredAndSortedFiles.length})</h2>
                  <div className="relative w-full sm:w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Search by file name..."
                      value={fileSearch}
                      onChange={(e) => setFileSearch(e.target.value)}
                      className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 pl-9 pr-3 py-2 text-sm text-gray-900 dark:text-white placeholder-gray-500 focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
                        <th className="px-5 py-3 text-left font-semibold text-gray-700 dark:text-gray-300">
                          <button onClick={() => toggleSort("name")} className="inline-flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400">
                            File Name <SortIcon colKey="name" />
                          </button>
                        </th>
                        <th className="px-5 py-3 text-left font-semibold text-gray-700 dark:text-gray-300">
                          <button onClick={() => toggleSort("status")} className="inline-flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400">
                            Status <SortIcon colKey="status" />
                          </button>
                        </th>
                        <th className="px-5 py-3 text-right font-semibold text-gray-700 dark:text-gray-300">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredAndSortedFiles.map((file) => (
                        <tr key={file.id} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50">
                          <td className="px-5 py-3 font-medium text-gray-900 dark:text-white break-all max-w-[280px]" title={file.name}>{file.name}</td>
                          <td className="px-5 py-3">
                            <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusBadgeClass(file.status)}`}>{file.status.toUpperCase()}</span>
                          </td>
                          <td className="px-5 py-3 text-right">
                            <button
                              onClick={() => navigate(`/single-file-result/${file.fileId ?? file.id}`, { state: { batchUuid: file.batchUuid, file } })}
                              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
                            >
                              View Result
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {filteredAndSortedFiles.length === 0 && (
                  <div className="px-5 py-8 text-center text-gray-500 dark:text-gray-400">
                    {fileSearch.trim() ? "No matching files." : "No files in this batch."}
                  </div>
                )}
              </div>

              {batchData.failed > 0 && (
                <div className="mt-6 rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-sm text-red-700 dark:text-red-300">
                  Upload issue detected. {batchData.failed} file(s) failed processing.
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
};

const MetricCard = ({ label, value, tone = "default" }: { label: string; value: string | number; tone?: string }) => (
  <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/30 px-4 py-3">
    <div className="text-xs text-gray-500 dark:text-gray-400">{label}</div>
    <div className={`mt-1 text-lg font-bold ${tone === "success" ? "text-emerald-600 dark:text-emerald-400" : tone === "warning" ? "text-amber-600 dark:text-amber-400" : tone === "danger" ? "text-red-600 dark:text-red-400" : "text-gray-900 dark:text-white"}`}>{value}</div>
  </div>
);

export default Internalbatchscreen;
