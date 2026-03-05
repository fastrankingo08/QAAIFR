import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { ArrowLeft, LayoutGrid, List, Plus, Search, User } from "lucide-react";
import Navbar from "../../components/Navbar";
import Sidebar from "../../components/Sidebar";
import { useGetDashboardQuery, useGetProcessesQuery, useGetUsersQuery } from "../../store/apiSlice";
import { getErrorMessage } from "../../store/errorUtils";

interface ProcessItem {
  id?: number;
  process_id?: number;
  name: string;
  description?: string;
  process_type?: string;
  status?: string;
  batches_count?: number;
  files_count?: number;
  created_at?: string;
  updated_at?: string;
  stats_card?: {
    batches?: number;
    files_total?: number;
    processed?: number;
    pending?: number;
    failed?: number;
    approved?: number;
    rework?: number;
    rejected?: number;
    breakout?: {
      processed_pct?: number;
      pending_pct?: number;
      failed_pct?: number;
      approved_pct?: number;
      rework_pct?: number;
      rejected_pct?: number;
    };
  };
  is_active?: boolean;
  owner_id?: number;
  owner_name?: string;
  manager_user_id?: number;
  manager_name?: string;
}

interface ProcessDistributionItem {
  process_id: number;
  process_name: string;
  total_files: number;
  completed_files: number;
  pending_files: number;
  failed_files: number;
}

type ProcessStats = {
  batches: number | null;
  total: number | null;
  completed: number | null;
  completedPct: number | null;
  pending: number | null;
  pendingPct: number | null;
  rework: number | null;
  reworkPct: number | null;
  progress: number | null;
};

interface DashboardProcessResponse {
  process_distribution?: ProcessDistributionItem[];
}

const ITEMS_PER_PAGE = 9;
type StatKey = keyof ProcessStats;

const Allprocesses = () => {
  const navigate = useNavigate();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [processes, setProcesses] = useState<ProcessItem[]>([]);
  const [processDistribution, setProcessDistribution] = useState<ProcessDistributionItem[]>([]);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [page, setPage] = useState(1);
  const hideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const toggleSidebar = () => setIsCollapsed((prev) => !prev);

  const { data: dashboardData, isLoading: dashLoading, error: dashError } = useGetDashboardQuery();
  const { data: processList = [], isLoading: procLoading } = useGetProcessesQuery();
  const { data: usersList = [] } = useGetUsersQuery(undefined, {
    skip: !processList.some((p) => (p.owner_id ?? p.manager_user_id) != null && !(p.owner_name ?? p.manager_name)),
  });

  const loading = dashLoading || procLoading;
  const error = dashError ? getErrorMessage(dashError, "Failed to load process list.") : "";
  const isAdmin = (dashboardData?.user?.role ?? "").toLowerCase() === "admin";

  useEffect(() => {
    if (dashboardData?.process_distribution) {
      setProcessDistribution(dashboardData.process_distribution);
    } else {
      setProcessDistribution([]);
    }
  }, [dashboardData]);

  const accessibleIds = useMemo(() => {
    const list = dashboardData?.accessible_processes ?? [];
    return new Set(list.map((p) => p.id).filter((id): id is number => typeof id === "number"));
  }, [dashboardData?.accessible_processes]);

  const usersById = useMemo(() => {
    const map = new Map<number, string>();
    usersList.forEach((u) => map.set(u.id, u.name ?? `User ${u.id}`));
    return map;
  }, [usersList]);

  const processesToShow = useMemo(() => {
    let list = isAdmin ? processList : processList.filter((p) => {
      const pid = p.id ?? p.process_id;
      return typeof pid === "number" && accessibleIds.has(pid);
    });
    if (accessibleIds.size === 0 && !isAdmin) return [];
    return list.map((p) => {
      const ownerId = p.owner_id ?? p.manager_user_id;
      const hasName = p.owner_name ?? p.manager_name;
      if (ownerId != null && !hasName && usersById.size > 0) {
        const resolvedName = usersById.get(ownerId);
        if (resolvedName) return { ...p, owner_name: p.owner_name ?? resolvedName, manager_name: p.manager_name ?? resolvedName };
      }
      return p;
    });
  }, [isAdmin, processList, accessibleIds, usersById]);

  useEffect(() => {
    setProcesses(processesToShow);
  }, [processesToShow]);

  useEffect(() => {
    return () => {
      if (hideTimeoutRef.current) {
        clearTimeout(hideTimeoutRef.current as unknown as number);
        hideTimeoutRef.current = null;
      }
    };
  }, []);

  const filteredProcesses = useMemo(() => {
    const query = searchTerm.toLowerCase();
    return processes.filter((p) => {
      return (
        p.name?.toLowerCase().includes(query) ||
        (p.process_type || "").toLowerCase().includes(query) ||
        (p.description || "").toLowerCase().includes(query)
      );
    });
  }, [processes, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredProcesses.length / ITEMS_PER_PAGE));
  const pagedProcesses = filteredProcesses.slice(
    (page - 1) * ITEMS_PER_PAGE,
    page * ITEMS_PER_PAGE
  );

  useEffect(() => {
    if (page > totalPages) setPage(1);
  }, [page, totalPages]);

  const formatCell = (value: number | null) => (typeof value === "number" ? value.toLocaleString() : "");

  const getStats = (process: ProcessItem): ProcessStats => {
    const statsCard = process.stats_card;
    if (statsCard) {
      const batches = typeof statsCard.batches === "number"
        ? statsCard.batches
        : typeof process.batches_count === "number"
          ? process.batches_count
          : null;
      const total = typeof statsCard.files_total === "number"
        ? statsCard.files_total
        : typeof process.files_count === "number"
          ? process.files_count
          : null;
      const completed = typeof statsCard.approved === "number"
        ? statsCard.approved
        : typeof statsCard.processed === "number"
          ? statsCard.processed
          : null;
      const pending = typeof statsCard.pending === "number" ? statsCard.pending : null;
      const rework = typeof statsCard.rework === "number"
        ? statsCard.rework
        : typeof statsCard.failed === "number"
          ? statsCard.failed
          : null;
      const completedPct = typeof statsCard.breakout?.approved_pct === "number"
        ? statsCard.breakout.approved_pct
        : (typeof total === "number" && typeof completed === "number" && total > 0
          ? (completed / total) * 100
          : null);
      const pendingPct = typeof statsCard.breakout?.pending_pct === "number"
        ? statsCard.breakout.pending_pct
        : (typeof total === "number" && typeof pending === "number" && total > 0
          ? (pending / total) * 100
          : null);
      const reworkPct = typeof statsCard.breakout?.rework_pct === "number"
        ? statsCard.breakout.rework_pct
        : (typeof total === "number" && typeof rework === "number" && total > 0
          ? (rework / total) * 100
          : null);
      const progress = typeof statsCard.breakout?.processed_pct === "number"
        ? Math.round(statsCard.breakout.processed_pct)
        : (typeof total === "number" && typeof completed === "number" && total > 0
          ? Math.round((completed / total) * 100)
          : null);
      return { batches, total, completed, completedPct, pending, pendingPct, rework, reworkPct, progress };
    }

    const processId = process.id ?? process.process_id;
    const matched = processDistribution.find(
      (row) =>
        (typeof processId === "number" && row.process_id === processId) ||
        row.process_name.toLowerCase() === process.name.toLowerCase()
    );

    if (!matched) {
      return {
        batches: typeof process.batches_count === "number" ? process.batches_count : null,
        total: null,
        completed: null,
        completedPct: null,
        pending: null,
        pendingPct: null,
        rework: null,
        reworkPct: null,
        progress: null,
      };
    }

    const total = matched.total_files;
    const completed = matched.completed_files;
    const pending = matched.pending_files;
    const rework = matched.failed_files;
    const progress = total ? Math.round((completed / total) * 100) : 0;

    return {
      batches: typeof process.batches_count === "number" ? process.batches_count : null,
      total,
      completed,
      completedPct: total > 0 ? (completed / total) * 100 : null,
      pending,
      pendingPct: total > 0 ? (pending / total) * 100 : null,
      rework,
      reworkPct: total > 0 ? (rework / total) * 100 : null,
      progress,
    };
  };

  const getProcessInitial = (name: string) => {
    const trimmed = name?.trim();
    return trimmed ? trimmed.charAt(0).toUpperCase() : "P";
  };

  const visibleListColumns: Array<{ key: StatKey; label: string; className?: string }> = useMemo(() => {
    const byKey: Array<{ key: StatKey; label: string; className?: string }> = [
      { key: "batches", label: "Batches" },
      { key: "total", label: "Total Files" },
      { key: "completed", label: "Completed" },
      { key: "pending", label: "Pending" },
      { key: "rework", label: "Rework" },
    ];
    return byKey.filter((column) =>
      pagedProcesses.some((process) => typeof getStats(process)[column.key] === "number")
    );
  }, [pagedProcesses, processDistribution]);

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 dark:from-gray-950 dark:via-gray-900 dark:to-slate-900">
      <Sidebar isCollapsed={isCollapsed} toggleSidebar={toggleSidebar} />

      <div className={`flex-1 transition-all duration-300 ${isCollapsed ? "pl-0 md:pl-[72px]" : "pl-0 md:pl-[240px]"}`}>
        <Navbar toggleSidebar={toggleSidebar} />

        <main className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {/* Hero Header */}
          <div className="mb-8 rounded-2xl bg-gradient-to-br from-[#2C71F6] via-[#1d4ed8] to-[#1e3a8a] dark:from-[#2563eb] dark:via-[#1d4ed8] dark:to-[#1e3a8a] p-8 shadow-xl shadow-blue-500/15 dark:shadow-blue-900/20">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => navigate(-1)}
                  className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm text-white hover:bg-white/30 transition-colors"
                  aria-label="Back"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">All Processes</h1>
                  <p className="mt-1 text-blue-100/90 text-sm">
                    {filteredProcesses.length} process{filteredProcesses.length !== 1 ? "es" : ""} • {filteredProcesses.length > 0 ? "View and manage" : "No processes yet"}
                  </p>
                </div>
              </div>
              {isAdmin && (
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    onClick={() => navigate("/addprocess")}
                    className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-[#1d4ed8] hover:bg-blue-50 transition-colors"
                  >
                    <Plus className="w-4 h-4" /> Add Process
                  </button>
                </div>
              )}
            </div>
          </div>

          {error && (
            <div className="mb-6 rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {/* Toolbar */}
          <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by process name..."
                className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-200 pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2C71F6]/30 focus:border-[#2C71F6]"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-500 dark:text-gray-400">View</span>
              <div className="flex rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-0.5">
                <button
                  onClick={() => setViewMode("grid")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${viewMode === "grid" ? "bg-[#2C71F6] text-white" : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"}`}
                >
                  <LayoutGrid className="w-4 h-4" /> Grid
                </button>
                <button
                  onClick={() => setViewMode("list")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${viewMode === "list" ? "bg-[#2C71F6] text-white" : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"}`}
                >
                  <List className="w-4 h-4" /> List
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
            {loading ? (
              <div className="py-16 text-center">
                <div className="inline-block h-8 w-8 animate-spin rounded-full border-2 border-[#2C71F6] border-t-transparent" />
                <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">Loading processes...</p>
              </div>
            ) : pagedProcesses.length === 0 ? (
              <div className="py-16 text-center">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-400 dark:text-gray-500 mb-4">
                  <LayoutGrid className="w-8 h-8" />
                </div>
                <p className="text-gray-600 dark:text-gray-400 font-medium">{searchTerm ? "No matching processes." : "No processes yet."}</p>
                <p className="text-sm text-gray-500 dark:text-gray-500 mt-1">
                  {searchTerm ? "Try a different search term." : "Add your first process to get started."}
                </p>
                {!searchTerm && isAdmin && (
                  <button
                    onClick={() => navigate("/addprocess")}
                    className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#2C71F6] text-white font-medium hover:bg-[#2563eb] transition-colors"
                  >
                    <Plus className="w-4 h-4" /> Add Process
                  </button>
                )}
              </div>
            ) : viewMode === "grid" ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 p-6">
                {pagedProcesses.map((process) => {
                  const stats = getStats(process);
                  const processKey = process.id ?? process.process_id ?? process.name;
                  return (
                    <div
                      key={processKey}
                      className="group rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/30 hover:border-[#2C71F6]/40 hover:shadow-md transition-all overflow-hidden"
                    >
                      <div className="p-5">
                        <div className="flex items-start gap-4">
                          <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-gradient-to-br from-[#2C71F6] to-[#1d4ed8] flex items-center justify-center shadow-sm">
                            <span className="text-white font-bold text-lg">{getProcessInitial(process.name)}</span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100 truncate">
                                {process.name}
                              </h3>
                              <span
                                className={`shrink-0 text-[10px] px-2 py-0.5 rounded-full font-medium ${
                                  (process.status || "").toLowerCase() === "active"
                                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
                                    : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                                }`}
                              >
                                {process.status || "unknown"}
                              </span>
                            </div>
                            {process.process_type && (
                              <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400 capitalize">
                                {process.process_type.replace(/_/g, " ")}
                              </p>
                            )}
                            {process.description && (
                              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400 line-clamp-2">
                                {process.description}
                              </p>
                            )}
                            {(process.owner_name || process.manager_name) && (
                              <div className="mt-1.5 flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-400">
                                <User className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">{(process.owner_name ?? process.manager_name) || "—"}</span>
                              </div>
                            )}
                            {typeof stats.total === "number" && (
                              <p className="mt-0.5 text-2xl font-bold text-[#2C71F6]">{formatCell(stats.total)}</p>
                            )}
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Total files</p>
                          </div>
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-2">
                          <div className="rounded-lg bg-white dark:bg-gray-900/50 px-3 py-2 border border-gray-100 dark:border-gray-700">
                            <div className="text-[10px] font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Batches</div>
                            <div className="text-sm font-bold mt-0.5 text-gray-700 dark:text-gray-200">{formatCell(stats.batches)}</div>
                          </div>
                          <div className="rounded-lg bg-white dark:bg-gray-900/50 px-3 py-2 border border-gray-100 dark:border-gray-700">
                            <div className="text-[10px] font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Total Files</div>
                            <div className="text-sm font-bold mt-0.5 text-[#2C71F6]">{formatCell(stats.total)}</div>
                          </div>
                        </div>

                        <div className="mt-5 grid grid-cols-2 gap-3">
                          {[
                            { label: "Completed", value: stats.completed, pct: stats.completedPct, color: "text-emerald-600 dark:text-emerald-400" },
                            { label: "Pending", value: stats.pending, pct: stats.pendingPct, color: "text-blue-600 dark:text-blue-400" },
                            { label: "Rework", value: stats.rework, pct: stats.reworkPct, color: "text-amber-600 dark:text-amber-400" },
                          ]
                            .filter((row) => typeof row.value === "number")
                            .map((row) => (
                              <div key={row.label} className="rounded-lg bg-white dark:bg-gray-900/50 px-3 py-2 border border-gray-100 dark:border-gray-700">
                                <div className="text-[10px] font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">{row.label}</div>
                                <div className={`text-sm font-bold mt-0.5 ${row.color}`}>{formatCell(row.value)}</div>
                                {typeof row.pct === "number" && (
                                  <div className="text-[10px] text-gray-500 dark:text-gray-400 mt-0.5">{row.pct.toFixed(1)}%</div>
                                )}
                              </div>
                            ))}
                        </div>

                        {typeof stats.progress === "number" && (
                          <div className="mt-4">
                            <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mb-1.5">
                              <span>Completion</span>
                              <span className="font-semibold">{stats.progress}%</span>
                            </div>
                            <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-r from-[#2C71F6] to-[#10B981] rounded-full transition-all"
                                style={{ width: `${stats.progress}%` }}
                              />
                            </div>
                          </div>
                        )}

                        <div className={`mt-5 grid gap-2 ${isAdmin ? "grid-cols-2" : "grid-cols-1"}`}>
                          <Link
                            to="/singleprocesscumulativedashboard"
                            state={{ processId: process.id ?? process.process_id, selectedProcess: process.name }}
                            className="w-full py-2.5 rounded-lg bg-[#2C71F6] text-white text-sm font-semibold hover:bg-[#2563eb] transition-colors text-center"
                          >
                            View Details
                          </Link>
                          {isAdmin && (
                            <Link
                              to={process.id != null || process.process_id != null ? `/addprocess/${process.id ?? process.process_id}` : "#"}
                              onClick={(e) => {
                                if (process.id === undefined && process.process_id === undefined) e.preventDefault();
                              }}
                              className={`w-full py-2.5 rounded-lg border border-[#2C71F6] text-[#2C71F6] text-sm font-semibold hover:bg-blue-50 dark:hover:bg-blue-950/20 transition-colors text-center ${process.id === undefined && process.process_id === undefined ? "pointer-events-none opacity-50" : ""}`}
                            >
                              Edit Config
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700">
                    <tr>
                      <th className="px-6 py-4 font-semibold text-gray-700 dark:text-gray-300">Process</th>
                      <th className="px-5 py-4 font-semibold text-gray-700 dark:text-gray-300">Manager</th>
                      {visibleListColumns.map((column) => (
                        <th key={column.key} className="px-5 py-4 font-semibold text-gray-700 dark:text-gray-300">
                          {column.label}
                        </th>
                      ))}
                      <th className="px-5 py-4 font-semibold text-gray-700 dark:text-gray-300 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedProcesses.map((process) => {
                      const stats = getStats(process);
                      const processKey = process.id ?? process.process_id ?? process.name;
                      return (
                        <tr key={processKey} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50/50 dark:hover:bg-gray-800/30 transition-colors">
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#2C71F6] to-[#1d4ed8] flex items-center justify-center text-white font-bold text-sm">
                                {getProcessInitial(process.name)}
                              </div>
                              <span className="font-medium text-gray-900 dark:text-gray-100">{process.name}</span>
                            </div>
                          </td>
                          <td className="px-5 py-4 text-gray-600 dark:text-gray-400">
                            {(process.owner_name || process.manager_name) ? (
                              <span className="flex items-center gap-1.5">
                                <User className="w-3.5 h-3.5 shrink-0" />
                                {process.owner_name ?? process.manager_name}
                              </span>
                            ) : (
                              <span className="text-gray-400 dark:text-gray-500">—</span>
                            )}
                          </td>
                          {visibleListColumns.map((column) => (
                            <td key={`${processKey}-${column.key}`} className={`px-5 py-4 ${column.className || "text-gray-700 dark:text-gray-300"}`}>
                              {formatCell(stats[column.key])}
                            </td>
                          ))}
                          <td className="px-5 py-4 text-right">
                            <div className="inline-flex items-center gap-2">
                              {isAdmin && (
                                <Link
                                  to={process.id != null || process.process_id != null ? `/addprocess/${process.id ?? process.process_id}` : "#"}
                                  onClick={(e) => {
                                    if (process.id === undefined && process.process_id === undefined) e.preventDefault();
                                  }}
                                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#2C71F6] text-[#2C71F6] text-sm font-medium hover:bg-blue-50 dark:hover:bg-blue-950/20 transition-colors ${process.id === undefined && process.process_id === undefined ? "pointer-events-none opacity-50" : ""}`}
                                >
                                  Edit
                                </Link>
                              )}
                              <Link
                                to="/singleprocesscumulativedashboard"
                                state={{ processId: process.id ?? process.process_id, selectedProcess: process.name }}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2C71F6] text-white text-sm font-medium hover:bg-[#2563eb] transition-colors"
                              >
                                View <ArrowLeft className="w-3.5 h-3.5 rotate-180" />
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {filteredProcesses.length > ITEMS_PER_PAGE && (
            <div className="mt-6 flex items-center justify-between px-6 py-4 border-t border-gray-200 dark:border-gray-700">
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Showing {(page - 1) * ITEMS_PER_PAGE + 1}–{Math.min(page * ITEMS_PER_PAGE, filteredProcesses.length)} of {filteredProcesses.length}
              </p>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Previous
                </button>
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let p: number;
                  if (totalPages <= 5) p = i + 1;
                  else if (page <= 3) p = i + 1;
                  else if (page >= totalPages - 2) p = totalPages - 4 + i;
                  else p = page - 2 + i;
                  return (
                    <button
                      key={p}
                      onClick={() => setPage(p)}
                      className={`min-w-[36px] px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                        page === p
                          ? "bg-[#2C71F6] text-white"
                          : "border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Next
                </button>
              </div>
            </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default Allprocesses;
