import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Search, Filter, Package, Calendar, ChevronUp, ChevronDown } from "lucide-react";
import Navbar from "../../components/Navbar";
import Sidebar from "../../components/Sidebar";
import { useListBatchesQuery, useGetProcessesFromDashboardQuery } from "../../store/apiSlice";
import { getErrorMessage } from "../../store/errorUtils";

interface BatchApiItem {
  public_uuid: string;
  name: string;
  status: string;
  total_files: number;
  process_name: string;
  creator_name?: string;
  creator_email?: string;
  created_at: string;
}

interface ProcessItem {
  id: number;
  name: string;
  is_active?: boolean;
}

const mapStatus = (status: string) => {
  const s = (status || "").toLowerCase();
  if (s === "completed") return "completed";
  if (s === "failed") return "failed";
  return "processing";
};

const statusStyles: Record<string, string> = {
  completed: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800",
  failed: "border-red-200 bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400 dark:border-red-800",
  processing: "border-amber-200 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800",
};

const DEFAULT_PAGE_SIZE = 10;
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

type SortKey = "batch" | "date" | "process" | "files" | "status";
type SortDir = "asc" | "desc";

const Batches = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [isCollapsed, setIsCollapsed] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [selectedProcessId, setSelectedProcessId] = useState<number | null>(
    (location.state?.processId as number | undefined) || null
  );
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sortBy, setSortBy] = useState<"latest" | "oldest">("latest");
  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [showFilters, setShowFilters] = useState(true);

  const { data: processesData = [] } = useGetProcessesFromDashboardQuery();
  const { data: batchesData = [], isLoading: batchesLoading, error: batchesError } = useListBatchesQuery();

  const processes = processesData as ProcessItem[];
  const batches = batchesData as BatchApiItem[];
  const loading = batchesLoading;
  const error = batchesError ? getErrorMessage(batchesError, "Unable to load batches.") : "";

  const filteredBatches = useMemo(() => {
    const startMs = startDate ? new Date(startDate).setHours(0, 0, 0, 0) : null;
    const endMs = endDate ? new Date(endDate).setHours(23, 59, 59, 999) : null;

    const selectedProcess = selectedProcessId != null
      ? processes.find((p) => p.id === selectedProcessId)
      : null;

    const base = batches.filter((batch) => {
      if (!batch) return false;

      const q = searchTerm.trim().toLowerCase();
      const fullUuid = (batch.public_uuid || "").toLowerCase();
      const shortId = (batch.public_uuid || "").slice(0, 8).toLowerCase();
      const creator = ((batch.creator_name || "") + " " + (batch.creator_email || "")).toLowerCase();
      const name = (batch.name || "").toLowerCase();
      const processName = (batch.process_name || "").toLowerCase();

      const searchMatch =
        !q ||
        fullUuid.includes(q) ||
        `batch-${shortId}`.includes(q) ||
        name.includes(q) ||
        creator.includes(q) ||
        processName.includes(q);

      const mappedStatus = mapStatus(batch.status);
      const statusMatch = selectedStatus === "all" || mappedStatus === selectedStatus;

      const processMatch =
        selectedProcessId == null ||
        selectedProcess == null ||
        (batch.process_name || "").toLowerCase() === (selectedProcess.name || "").toLowerCase();

      const created = new Date(batch.created_at).getTime();
      const dateMatch = (!startMs || created >= startMs) && (!endMs || created <= endMs);

      return searchMatch && statusMatch && processMatch && dateMatch;
    });

    const mult = sortDir === "asc" ? 1 : -1;
    return base.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "batch") {
        cmp = (a.name || a.public_uuid || "").localeCompare(b.name || b.public_uuid || "", undefined, { sensitivity: "base" });
      } else if (sortKey === "process") {
        cmp = (a.process_name || "").localeCompare(b.process_name || "", undefined, { sensitivity: "base" });
      } else if (sortKey === "files") {
        cmp = (a.total_files ?? 0) - (b.total_files ?? 0);
      } else if (sortKey === "status") {
        cmp = mapStatus(a.status).localeCompare(mapStatus(b.status), undefined, { sensitivity: "base" });
      } else {
        cmp = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      }
      return mult * cmp;
    });
  }, [batches, searchTerm, selectedStatus, selectedProcessId, startDate, endDate, sortKey, sortDir, processes]);

  useEffect(() => {
    if (sortBy === "latest") {
      setSortKey("date");
      setSortDir("desc");
    } else {
      setSortKey("date");
      setSortDir("asc");
    }
  }, [sortBy]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir(key === "date" ? "desc" : "asc");
    }
    setCurrentPage(1);
  };

  const totalPages = Math.max(1, Math.ceil(filteredBatches.length / pageSize));
  const paginatedBatches = filteredBatches.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const startItem = filteredBatches.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, filteredBatches.length);

  const clearFilters = () => {
    setSelectedProcessId(null);
    setSelectedStatus("all");
    setStartDate("");
    setEndDate("");
    setSortBy("latest");
    setSearchTerm("");
    setCurrentPage(1);
    setPageSize(DEFAULT_PAGE_SIZE);
  };

  const hasActiveFilters = searchTerm || selectedStatus !== "all" || selectedProcessId != null || startDate || endDate;

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 dark:from-gray-950 dark:via-gray-900 dark:to-slate-900 overflow-x-hidden">
      <Sidebar isCollapsed={isCollapsed} toggleSidebar={() => setIsCollapsed((p) => !p)} />
      <div className={`flex-1 transition-all duration-300 ${isCollapsed ? "pl-0 md:pl-[72px]" : "pl-0 md:pl-[240px]"}`}>
        <Navbar toggleSidebar={() => setIsCollapsed((p) => !p)} />

        <main className="mx-auto w-full max-w-[1320px] px-4 py-6 sm:px-6 lg:px-8">
          {/* Hero Header */}
          <div className="mb-8 rounded-2xl bg-gradient-to-br from-[#2C71F6] via-[#1d4ed8] to-[#1e3a8a] dark:from-[#2563eb] dark:via-[#1d4ed8] dark:to-[#1e3a8a] p-8 shadow-xl shadow-blue-500/15 dark:shadow-blue-900/20">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm">
                  <Package className="w-7 h-7 text-white" />
                </div>
                <div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Batch Management</h1>
                  <p className="mt-1 text-indigo-100 text-sm">View and manage all uploaded file batches</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate("/fileupload")}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-6 text-sm font-semibold text-indigo-600 shadow-lg hover:bg-indigo-50 transition-colors"
              >
                <Package className="w-4 h-4" />
                Upload New Batch
              </button>
            </div>
          </div>

          {/* Filters Card */}
          <div className="mb-6 rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
            <button
              type="button"
              onClick={() => setShowFilters((p) => !p)}
              className="w-full flex items-center justify-between px-5 py-4 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
            >
              <div className="flex items-center gap-2">
                <Filter className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                <span className="font-semibold text-gray-900 dark:text-white">Filters</span>
                {hasActiveFilters && (
                  <span className="rounded-full bg-indigo-100 dark:bg-indigo-900/50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 dark:text-indigo-300">
                    Active
                  </span>
                )}
              </div>
              <ChevronDown className={`w-5 h-5 text-gray-500 transition-transform ${showFilters ? "rotate-180" : ""}`} />
            </button>

            {showFilters && (
              <div className="border-t border-gray-200 dark:border-gray-700 p-5 bg-gray-50/50 dark:bg-gray-800/30">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
                  <div className="lg:col-span-2">
                    <label className="mb-1.5 block text-xs font-medium text-gray-500 dark:text-gray-400">Search</label>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        value={searchTerm}
                        onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                        placeholder="Batch ID, name, process, creator..."
                        className="h-10 w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-900 pl-9 pr-3 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-gray-500 dark:text-gray-400">Process</label>
                    <select
                      value={selectedProcessId ?? ""}
                      onChange={(e) => {
                        setSelectedProcessId(e.target.value ? Number(e.target.value) : null);
                        setCurrentPage(1);
                      }}
                      className="h-10 w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="">All Process</option>
                      {processes
                        .filter((p) => p.is_active !== false)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-gray-500 dark:text-gray-400">Status</label>
                    <select
                      value={selectedStatus}
                      onChange={(e) => { setSelectedStatus(e.target.value); setCurrentPage(1); }}
                      className="h-10 w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="all">All Status</option>
                      <option value="processing">Processing</option>
                      <option value="completed">Completed</option>
                      <option value="failed">Failed</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-gray-500 dark:text-gray-400">Sort</label>
                    <select
                      value={sortBy}
                      onChange={(e) => { setSortBy(e.target.value as "latest" | "oldest"); setCurrentPage(1); }}
                      className="h-10 w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="latest">Latest first</option>
                      <option value="oldest">Oldest first</option>
                    </select>
                  </div>

                  <div className="flex items-end gap-2">
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="h-10 flex-1 rounded-lg border border-gray-200 dark:border-gray-600 px-4 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                    >
                      Reset
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-gray-500 dark:text-gray-400">Start Date</label>
                    <div className="relative">
                      <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => { setStartDate(e.target.value); setCurrentPage(1); }}
                        className="h-10 w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-900 pl-9 pr-3 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-gray-500 dark:text-gray-400">End Date</label>
                    <div className="relative">
                      <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) => { setEndDate(e.target.value); setCurrentPage(1); }}
                        className="h-10 w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-900 pl-9 pr-3 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Table Card */}
          <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700 bg-gray-50/80 dark:bg-gray-800/50">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">All Batches</h2>
              <span className="text-sm text-gray-500 dark:text-gray-400">
                {filteredBatches.length} batch{filteredBatches.length !== 1 ? "es" : ""}
              </span>
            </div>

            {error && (
              <div className="mx-6 mt-4 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-sm text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            {loading ? (
              <div className="py-16 text-center">
                <div className="inline-block h-8 w-8 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
                <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">Loading batches...</p>
              </div>
            ) : paginatedBatches.length === 0 ? (
              <div className="py-16 text-center">
                <Package className="mx-auto h-12 w-12 text-gray-300 dark:text-gray-600" />
                <p className="mt-3 text-sm font-medium text-gray-900 dark:text-white">No batches found</p>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  {hasActiveFilters ? "Try adjusting your filters." : "Upload a batch to get started."}
                </p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="min-w-[900px] w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/80">
                        <th className="px-6 py-4 text-left">
                          <button type="button" onClick={() => toggleSort("batch")} className="flex items-center gap-1 font-medium text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white">
                            Batch ID {sortKey === "batch" ? (sortDir === "asc" ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />) : null}
                          </button>
                        </th>
                        <th className="px-6 py-4 text-left">
                          <button type="button" onClick={() => toggleSort("date")} className="flex items-center gap-1 font-medium text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white">
                            Date & Time {sortKey === "date" ? (sortDir === "asc" ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />) : null}
                          </button>
                        </th>
                        <th className="px-6 py-4 text-left">
                          <button type="button" onClick={() => toggleSort("process")} className="flex items-center gap-1 font-medium text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white">
                            Process {sortKey === "process" ? (sortDir === "asc" ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />) : null}
                          </button>
                        </th>
                        <th className="px-6 py-4 text-left">
                          <button type="button" onClick={() => toggleSort("files")} className="flex items-center gap-1 font-medium text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white">
                            Files {sortKey === "files" ? (sortDir === "asc" ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />) : null}
                          </button>
                        </th>
                        <th className="px-6 py-4 text-left">
                          <button type="button" onClick={() => toggleSort("status")} className="flex items-center gap-1 font-medium text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white">
                            Status {sortKey === "status" ? (sortDir === "asc" ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />) : null}
                          </button>
                        </th>
                        <th className="px-6 py-4 text-left font-medium text-gray-600 dark:text-gray-400">Uploaded By</th>
                        <th className="px-6 py-4 text-center font-medium text-gray-600 dark:text-gray-400">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                      {paginatedBatches.map((batch) => {
                        const normalized = mapStatus(batch.status);
                        const creator = batch.creator_name || batch.creator_email || "—";
                        const shortId = (batch.public_uuid || "").slice(0, 8).toUpperCase();
                        return (
                          <tr key={batch.public_uuid} className="hover:bg-gray-50/80 dark:hover:bg-gray-800/50 transition-colors">
                            <td className="px-6 py-4 font-mono text-sm font-medium text-gray-900 dark:text-white">
                              BATCH-{shortId}
                            </td>
                            <td className="px-6 py-4 text-gray-600 dark:text-gray-300 whitespace-nowrap">
                              {new Date(batch.created_at).toLocaleString()}
                            </td>
                            <td className="px-6 py-4 text-gray-600 dark:text-gray-300">{batch.process_name || "—"}</td>
                            <td className="px-6 py-4 text-gray-600 dark:text-gray-300">{batch.total_files ?? "—"}</td>
                            <td className="px-6 py-4">
                              <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-medium ${statusStyles[normalized] ?? statusStyles.processing}`}>
                                {normalized.charAt(0).toUpperCase() + normalized.slice(1)}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-gray-600 dark:text-gray-300">{creator}</td>
                            <td className="px-6 py-4 text-center">
                              <button
                                type="button"
                                onClick={() => navigate(`/batches/${batch.public_uuid}`)}
                                className="inline-flex h-9 items-center rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
                              >
                                View
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 px-6 py-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/30">
                  <div className="flex items-center gap-4">
                    <span className="text-sm text-gray-500 dark:text-gray-400">
                      Showing {startItem}–{endItem} of {filteredBatches.length}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-gray-500 dark:text-gray-400">Per page</span>
                      <select
                        value={pageSize}
                        onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
                        className="h-9 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        {PAGE_SIZE_OPTIONS.map((n) => (
                          <option key={n} value={n}>{n}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setCurrentPage(1)}
                      disabled={currentPage === 1}
                      className="h-9 rounded-lg border border-gray-200 dark:border-gray-600 px-3 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      First
                    </button>
                    <button
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className="h-9 rounded-lg border border-gray-200 dark:border-gray-600 px-3 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Previous
                    </button>
                    <span className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                      {currentPage} / {totalPages}
                    </span>
                    <button
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      disabled={currentPage >= totalPages}
                      className="h-9 rounded-lg border border-gray-200 dark:border-gray-600 px-3 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Next
                    </button>
                    <button
                      onClick={() => setCurrentPage(totalPages)}
                      disabled={currentPage >= totalPages}
                      className="h-9 rounded-lg border border-gray-200 dark:border-gray-600 px-3 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Last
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

export default Batches;
