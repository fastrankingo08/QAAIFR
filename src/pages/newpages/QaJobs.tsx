import { useCallback, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { RotateCw, Search, ChevronUp, ChevronDown } from "lucide-react";
import Navbar from "../../components/Navbar";
import Sidebar from "../../components/Sidebar";
import { useListQaJobsQuery, useRetryQaJobMutation, useGetProcessesFromDashboardQuery } from "../../store/apiSlice";
import { getErrorMessage, type ApiError } from "../../store/errorUtils";

const RETRY_COOLDOWN_MS = 2000;
const DEFAULT_PAGE_SIZE = 10;
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

type SortKey = "file" | "process" | "batch" | "status" | "created";
type SortDir = "asc" | "desc";

interface QaJob {
  id: number;
  public_uuid?: string;
  uuid?: string;
  job_uuid?: string;
  job_id?: number;
  file_id?: number;
  file_uuid?: string;
  filename?: string;
  original_filename?: string;
  file_name?: string;
  status: string;
  qa_score?: number | null;
  process_name?: string;
  batch_name?: string;
  batch_uuid?: string;
  created_at?: string;
  completed_at?: string;
}

const getJobIdentifier = (job: QaJob): string | number | null => {
  const j = job as QaJob & { uuid?: string; job_uuid?: string; job_id?: number };
  const uuid = j.public_uuid ?? j.uuid ?? j.job_uuid;
  if (uuid && typeof uuid === "string" && uuid.trim()) return uuid.trim();
  const id = j.id ?? j.job_id;
  if (id != null && typeof id === "number") return id;
  return null;
};

const displayFileName = (job: QaJob): string => {
  const name = job.original_filename || job.filename || (job as { file_name?: string }).file_name;
  if (name && typeof name === "string") return name;
  const uuid = job.file_uuid || job.public_uuid;
  if (uuid && typeof uuid === "string") return `${uuid.slice(0, 8)}…`;
  return "—";
};

const statusStyles: Record<string, string> = {
  completed: "border-[#9FE1B8] bg-[#EBFFF2] text-[#1E9E4A] dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-800",
  processing: "border-[#F3D8A0] bg-[#FFF7E8] text-[#C68818] dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-800",
  in_progress: "border-[#F3D8A0] bg-[#FFF7E8] text-[#C68818] dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-800",
  failed: "border-[#F7C7C5] bg-[#FFF3F3] text-[#D64541] dark:bg-red-950/30 dark:text-red-400 dark:border-red-800",
  pending: "border-[#DCE2EE] bg-[#F1F4FA] text-[#6C7486] dark:bg-slate-800/50 dark:text-slate-400 dark:border-slate-700",
};

const getStatusStyle = (status: string) =>
  statusStyles[(status || "").toLowerCase()] ?? "border-[#DCE2EE] bg-[#F1F4FA] text-[#6C7486]";

const _inFlightRetries = new Set<string>();

const QaJobs = () => {
  const navigate = useNavigate();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [selectedProcessId, setSelectedProcessId] = useState<number | null>(null);
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [sortBy, setSortBy] = useState<"latest" | "oldest">("latest");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [sortKey, setSortKey] = useState<SortKey>("created");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [retryingKeys, setRetryingKeys] = useState<Set<string>>(new Set());
  const [retryError, setRetryError] = useState<string | null>(null);
  const [retrySuccess, setRetrySuccess] = useState<string | null>(null);
  const lastRetryTimeRef = useRef<Record<string, number>>({});

  const [retryJob] = useRetryQaJobMutation();
  const { data: jobs = [], isLoading: loading, error: queryError, refetch: refetchJobs } = useListQaJobsQuery();
  const { data: processes = [] } = useGetProcessesFromDashboardQuery();

  const error = queryError ? getErrorMessage(queryError, "Unable to load QA jobs.") : "";
  const toggleSidebar = () => setIsCollapsed((prev) => !prev);

  const selectedProcessName = useMemo(() => {
    if (selectedProcessId == null) return null;
    const p = (processes as { id: number; name: string }[]).find((x) => x.id === selectedProcessId);
    return p?.name ?? null;
  }, [processes, selectedProcessId]);

  const filtered = useMemo(() => {
    const term = appliedSearch.toLowerCase().trim();
    const base = jobs.filter((j) => {
      if (!j) return false;
      const name = j.original_filename || j.filename || (j as { file_name?: string }).file_name || "";
      const searchMatch =
        !term ||
        name.toLowerCase().includes(term) ||
        (j.process_name || "").toLowerCase().includes(term) ||
        (j.batch_name || "").toLowerCase().includes(term) ||
        (j.status || "").toLowerCase().includes(term) ||
        (j.public_uuid || j.file_uuid || "").toLowerCase().includes(term);
      const processMatch =
        selectedProcessId == null ||
        selectedProcessName == null ||
        (j.process_name || "").toLowerCase() === selectedProcessName.toLowerCase() ||
        (j as { process_id?: number }).process_id === selectedProcessId;
      const statusMatch =
        selectedStatus === "all" ||
        (j.status || "").toLowerCase() === selectedStatus.toLowerCase();
      return searchMatch && processMatch && statusMatch;
    });
    return base;
  }, [jobs, appliedSearch, selectedProcessId, selectedStatus, selectedProcessName]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    const mult = sortDir === "asc" ? 1 : -1;
    arr.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "file") {
        cmp = displayFileName(a).localeCompare(displayFileName(b), undefined, { sensitivity: "base" });
      } else if (sortKey === "process") {
        cmp = (a.process_name || "").localeCompare(b.process_name || "", undefined, { sensitivity: "base" });
      } else if (sortKey === "batch") {
        cmp = (a.batch_name || "").localeCompare(b.batch_name || "", undefined, { sensitivity: "base" });
      } else if (sortKey === "status") {
        cmp = (a.status || "").localeCompare(b.status || "", undefined, { sensitivity: "base" });
      } else {
        const ta = a.created_at ? new Date(a.created_at).getTime() : 0;
        const tb = b.created_at ? new Date(b.created_at).getTime() : 0;
        cmp = ta - tb;
      }
      return mult * cmp;
    });
    return arr;
  }, [filtered, sortKey, sortDir]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir(key === "created" ? "desc" : "asc");
    }
    setCurrentPage(1);
  };

  const getJobKey = (job: QaJob): string => {
    const id = getJobIdentifier(job);
    if (id != null) return String(id);
    return `job-${job.id ?? job.file_id ?? job.file_uuid ?? ""}`;
  };

  const handleRetry = useCallback(
    async (job: QaJob) => {
      const identifier = getJobIdentifier(job);
      if (identifier == null) {
        setRetryError("Job has no valid identifier.");
        return;
      }
      const key = String(identifier);
      const now = Date.now();
      if (_inFlightRetries.has(key)) return;
      if ((lastRetryTimeRef.current[key] ?? 0) + RETRY_COOLDOWN_MS > now) return;
      _inFlightRetries.add(key);
      lastRetryTimeRef.current[key] = now;
      setRetryError(null);
      setRetrySuccess(null);
      setRetryingKeys((prev) => new Set(prev).add(key));
      try {
        const result = await retryJob(identifier).unwrap();
        setRetrySuccess(`Job queued for retry. Status: ${(result as { status?: string })?.status ?? "pending"}.`);
        refetchJobs();
      } catch (err: unknown) {
        setRetryError(getErrorMessage(err as ApiError, "Retry failed"));
      } finally {
        _inFlightRetries.delete(key);
        setRetryingKeys((prev) => {
          const s = new Set(prev);
          s.delete(key);
          return s;
        });
      }
    },
    [retryJob, refetchJobs]
  );

  const handleApply = () => {
    setAppliedSearch(searchTerm);
    setCurrentPage(1);
  };

  const handleReset = () => {
    setSearchTerm("");
    setAppliedSearch("");
    setSelectedProcessId(null);
    setSelectedStatus("all");
    setSortBy("latest");
    setSortKey("created");
    setSortDir("desc");
    setCurrentPage(1);
    setPageSize(DEFAULT_PAGE_SIZE);
    setRetryError(null);
    setRetrySuccess(null);
  };

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const paginated = sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const startItem = sorted.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, sorted.length);

  const getViewUuid = (job: QaJob): string | null => {
    const uuid = job.file_uuid ?? job.public_uuid;
    return uuid && typeof uuid === "string" ? uuid : null;
  };

  return (
    <div className="flex min-h-screen bg-[#F7F9FC] dark:bg-gray-950 overflow-x-hidden">
      <Sidebar isCollapsed={isCollapsed} toggleSidebar={toggleSidebar} />
      <div className={`flex-1 transition-all duration-300 ${isCollapsed ? "pl-0 md:pl-[72px]" : "pl-0 md:pl-[240px]"}`}>
        <Navbar toggleSidebar={toggleSidebar} />
        <main className="mx-auto w-full max-w-[1280px] px-3 py-4 sm:px-6 sm:py-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-[22px] font-semibold text-[#202020] dark:text-white">QA Jobs</h1>
              <p className="mt-1 text-xs text-[#8A93A8] dark:text-gray-400">View and manage QA job status</p>
            </div>
          </div>

          {/* Filters */}
          <div className="rounded-xl border border-[#E5EAF3] dark:border-gray-700 bg-white dark:bg-gray-900 p-3 sm:p-4">
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-6">
              <select
                value={selectedProcessId ?? ""}
                onChange={(e) => {
                  setSelectedProcessId(e.target.value ? Number(e.target.value) : null);
                  setCurrentPage(1);
                }}
                className="h-9 rounded-md border border-[#D7DEEA] dark:border-gray-600 bg-white dark:bg-gray-900 px-2 text-xs text-[#2A3143] dark:text-gray-200"
              >
                <option value="">All Process</option>
                {(processes as { id: number; name: string; is_active?: boolean }[])
                  .filter((p) => p.is_active !== false)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>

              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as "latest" | "oldest");
                  setSortDir(e.target.value === "latest" ? "desc" : "asc");
                  setSortKey("created");
                  setCurrentPage(1);
                }}
                className="h-9 rounded-md border border-[#D7DEEA] dark:border-gray-600 bg-white dark:bg-gray-900 px-2 text-xs text-[#2A3143] dark:text-gray-200"
              >
                <option value="latest">Latest</option>
                <option value="oldest">Oldest</option>
              </select>

              <select
                value={selectedStatus}
                onChange={(e) => {
                  setSelectedStatus(e.target.value);
                  setCurrentPage(1);
                }}
                className="h-9 rounded-md border border-[#D7DEEA] dark:border-gray-600 bg-white dark:bg-gray-900 px-2 text-xs text-[#2A3143] dark:text-gray-200"
              >
                <option value="all">All Status</option>
                <option value="completed">Completed</option>
                <option value="processing">Processing</option>
                <option value="pending">Pending</option>
                <option value="failed">Failed</option>
              </select>

              <div className="flex gap-2 xl:col-span-2">
                <button
                  type="button"
                  onClick={handleReset}
                  className="h-9 flex-1 rounded-md border border-[#D7DEEA] dark:border-gray-600 bg-white dark:bg-gray-800 px-3 text-xs font-medium text-[#5E6C85] dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={handleApply}
                  className="h-9 flex-1 rounded-md bg-[#4B61F0] dark:bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Apply
                </button>
              </div>
            </div>

            <div className="mt-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleApply()}
                  placeholder="Search by Job ID, file name, process or batch..."
                  className="h-9 w-full rounded-md border border-[#D7DEEA] dark:border-gray-600 bg-white dark:bg-gray-900 pl-9 pr-3 text-xs text-[#2A3143] dark:text-gray-200 placeholder:text-[#9AA4BA]"
                />
              </div>
            </div>
          </div>

          {/* Alerts */}
          {error && (
            <div className="mt-4 rounded-md border border-[#F7C7C5] dark:border-red-800 bg-[#FFF3F3] dark:bg-red-950/30 px-4 py-3 text-sm text-[#D64541] dark:text-red-400">
              {error}
            </div>
          )}
          {retryError && (
            <div className="mt-4 rounded-md border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-sm text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
              <span>{retryError}</span>
              <button type="button" onClick={() => setRetryError(null)} className="text-amber-600 dark:text-amber-400 font-medium hover:underline">
                Dismiss
              </button>
            </div>
          )}
          {retrySuccess && (
            <div className="mt-4 rounded-md border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2">
              <span>{retrySuccess}</span>
              <button type="button" onClick={() => setRetrySuccess(null)} className="text-emerald-600 dark:text-emerald-400 font-medium hover:underline">
                Dismiss
              </button>
            </div>
          )}

          {/* Table */}
          <div className="mt-4 rounded-xl border border-[#E5EAF3] dark:border-gray-700 bg-white dark:bg-gray-900 p-3 sm:p-4">
            <div className="mb-3 text-sm font-medium text-[#202020] dark:text-white">All QA Jobs</div>

            {loading ? (
              <div className="py-12 text-center text-sm text-[#8A93A8] dark:text-gray-400">Loading QA jobs...</div>
            ) : (
              <>
                <div className="overflow-auto rounded-lg border border-[#E7EBF3] dark:border-gray-700">
                  <table className="min-w-[800px] w-full text-left text-xs sm:text-sm border-collapse">
                    <thead className="bg-[#F7F9FC] dark:bg-gray-800/80 text-[#56627A] dark:text-gray-400">
                      <tr>
                        <th className="px-3 py-2.5 font-medium border-b border-[#E5EAF3] dark:border-gray-700">
                          <button type="button" onClick={() => toggleSort("file")} className="flex items-center gap-1 hover:text-[#2A3143] dark:hover:text-white">
                            File Name {sortKey === "file" ? (sortDir === "asc" ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />) : null}
                          </button>
                        </th>
                        <th className="px-3 py-2.5 font-medium border-b border-[#E5EAF3] dark:border-gray-700">
                          <button type="button" onClick={() => toggleSort("process")} className="flex items-center gap-1 hover:text-[#2A3143] dark:hover:text-white">
                            Process {sortKey === "process" ? (sortDir === "asc" ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />) : null}
                          </button>
                        </th>
                        <th className="px-3 py-2.5 font-medium border-b border-[#E5EAF3] dark:border-gray-700">
                          <button type="button" onClick={() => toggleSort("batch")} className="flex items-center gap-1 hover:text-[#2A3143] dark:hover:text-white">
                            Batch {sortKey === "batch" ? (sortDir === "asc" ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />) : null}
                          </button>
                        </th>
                        <th className="px-3 py-2.5 font-medium border-b border-[#E5EAF3] dark:border-gray-700">
                          <button type="button" onClick={() => toggleSort("status")} className="flex items-center gap-1 hover:text-[#2A3143] dark:hover:text-white">
                            Status {sortKey === "status" ? (sortDir === "asc" ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />) : null}
                          </button>
                        </th>
                        <th className="px-3 py-2.5 font-medium border-b border-[#E5EAF3] dark:border-gray-700">
                          <button type="button" onClick={() => toggleSort("created")} className="flex items-center gap-1 hover:text-[#2A3143] dark:hover:text-white">
                            Created {sortKey === "created" ? (sortDir === "asc" ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />) : null}
                          </button>
                        </th>
                        <th className="px-3 py-2.5 text-center font-medium border-b border-[#E5EAF3] dark:border-gray-700">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginated.length > 0 ? (
                        paginated.map((job, idx) => {
                          const isFailed = (job.status || "").toLowerCase() === "failed";
                          const isRetrying = retryingKeys.has(getJobKey(job));
                          const viewUuid = getViewUuid(job);
                          return (
                            <tr key={job.id || job.public_uuid || idx} className="border-t border-[#EEF2F8] dark:border-gray-700 text-[#2A3143] dark:text-gray-200 hover:bg-[#F7F9FC] dark:hover:bg-gray-800/50">
                              <td className="px-3 py-2.5 break-all">{displayFileName(job)}</td>
                              <td className="px-3 py-2.5">{job.process_name || "—"}</td>
                              <td className="px-3 py-2.5">{job.batch_name || job.batch_uuid?.slice(0, 8) || "—"}</td>
                              <td className="px-3 py-2.5">
                                <div className="flex items-center gap-2">
                                  <span className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-medium ${getStatusStyle(job.status)}`}>
                                    {(job.status || "Unknown").replace(/_/g, " ")}
                                  </span>
                                  {isFailed && (
                                    <button
                                      type="button"
                                      disabled={isRetrying}
                                      onClick={() => handleRetry(job)}
                                      title="Retry job"
                                      className="p-1 rounded text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/50 disabled:opacity-50"
                                    >
                                      <RotateCw className={`w-4 h-4 ${isRetrying ? "animate-spin" : ""}`} />
                                    </button>
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-2.5 whitespace-nowrap">
                                {job.created_at ? new Date(job.created_at).toLocaleString() : "—"}
                              </td>
                              <td className="px-3 py-2.5 text-center">
                                {viewUuid ? (
                                  <button
                                    type="button"
                                    onClick={() => navigate(`/single-file-result/${viewUuid}`)}
                                    className="h-7 rounded-md border border-[#D7DEEA] dark:border-gray-600 bg-white dark:bg-gray-800 px-3 text-[11px] font-medium text-[#4F5D79] dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                                  >
                                    View
                                  </button>
                                ) : (
                                  <span className="text-[#9AA4BA] dark:text-gray-500">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={6} className="px-3 py-12 text-center text-sm text-[#8A93A8] dark:text-gray-400">
                            {appliedSearch || selectedStatus !== "all" || selectedProcessId != null
                              ? "No jobs match your filters."
                              : "No QA jobs found."}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex items-center gap-4">
                    <span className="text-xs text-[#7B869C] dark:text-gray-400">
                      Showing {startItem}–{endItem} of {sorted.length}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[#7B869C] dark:text-gray-400">Per page</span>
                      <select
                        value={pageSize}
                        onChange={(e) => {
                          setPageSize(Number(e.target.value));
                          setCurrentPage(1);
                        }}
                        className="h-8 rounded border border-[#D7DEEA] dark:border-gray-600 bg-white dark:bg-gray-900 px-2 text-xs text-[#2A3143] dark:text-gray-200"
                      >
                        {PAGE_SIZE_OPTIONS.map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setCurrentPage(1)}
                      disabled={currentPage === 1}
                      className="h-8 rounded border border-[#D7DEEA] dark:border-gray-600 px-2 text-xs disabled:opacity-50"
                    >
                      Previous
                    </button>
                    <span className="text-xs text-[#7B869C] dark:text-gray-400">
                      {currentPage} / {totalPages}
                    </span>
                    <button
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      disabled={currentPage >= totalPages}
                      className="h-8 rounded border border-[#D7DEEA] dark:border-gray-600 px-2 text-xs disabled:opacity-50"
                    >
                      Next
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default QaJobs;
