import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, ClipboardList, ChevronUp, ChevronDown, ChevronRight } from "lucide-react";
import Navbar from "../../components/Navbar";
import Sidebar from "../../components/Sidebar";
import { useGetCumulativeOverallQuery, useGetProcessesFromDashboardQuery } from "../../store/apiSlice";
import { getErrorMessage } from "../../store/errorUtils";

interface OverallDashboardApiResponse {
  processes: Array<{
    process_id: number;
    process_name: string;
    process_description: string;
    total_unique: number;
    verified: number;
    pending: number;
    failed: number;
    total_checks: number;
  }>;
  recent_unique_numbers: Array<{
    phone_number: string;
    process_id: number;
    process_name: string;
    result_status: string;
    cumulative_count: number;
    last_updated: string;
    cumulative_score: number | null;
  }>;
}

interface ProcessItem {
  id: number;
  name: string;
}

interface ProcessCard {
  processId: number;
  name: string;
  totalChecks: number;
  verified: number;
  pending: number;
  failed: number;
}

interface RecordItem {
  phone: string;
  processId: number;
  status: "verified" | "pending" | "failed";
  cumulativeCount: number;
  lastUpdated: string;
  lastUpdatedRaw: string;
}

const mapResultStatus = (status: string): "verified" | "pending" | "failed" => {
  const normalized = (status || "").toLowerCase();
  if (normalized === "verified" || normalized === "approved") return "verified";
  if (normalized === "failed" || normalized === "rejected") return "failed";
  return "pending";
};

const formatRelativeTime = (value: string) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / (1000 * 60));
  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins} min ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours} hr ago`;
  return date.toLocaleDateString();
};

const statusStyles: Record<string, string> = {
  verified: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800",
  pending: "border-amber-200 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800",
  failed: "border-red-200 bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400 dark:border-red-800",
};

const initialStyle = (name: string) => {
  const n = name.toLowerCase();
  if (n.includes("sparta")) return "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300";
  if (n.includes("vee")) return "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300";
  return "bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-300";
};

const DEFAULT_PAGE_SIZE = 10;
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
type SortKey = "phone" | "status" | "count" | "updated";
type SortDir = "asc" | "desc";

const Allprocesscumulativdashboard = () => {
  const navigate = useNavigate();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [cards, setCards] = useState<ProcessCard[]>([]);
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [selectedProcessId, setSelectedProcessId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedPhone, setSelectedPhone] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("updated");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const suggestionRef = useRef<HTMLDivElement>(null);

  const { data: resultData, isLoading: queryLoading, error: queryError } = useGetCumulativeOverallQuery(10);
  const { data: processList = [] } = useGetProcessesFromDashboardQuery();

  useEffect(() => {
    if (!resultData) return;
    const payload = resultData as OverallDashboardApiResponse;
    let mappedCards: ProcessCard[] = (payload.processes || []).map((proc) => ({
      processId: proc.process_id,
      name: proc.process_name,
      totalChecks: proc.total_checks || 0,
      verified: proc.verified || 0,
      pending: proc.pending || 0,
      failed: proc.failed || 0,
    }));

    const mappedRecords: RecordItem[] = (payload.recent_unique_numbers || []).map((item) => ({
      phone: item.phone_number,
      processId: item.process_id,
      status: mapResultStatus(item.result_status),
      cumulativeCount: item.cumulative_count || 0,
      lastUpdated: formatRelativeTime(item.last_updated),
      lastUpdatedRaw: item.last_updated || "",
    }));

    if (mappedCards.length === 0) {
      mappedCards = (processList as ProcessItem[]).map((process) => ({
        processId: process.id,
        name: process.name,
        totalChecks: 0,
        verified: 0,
        pending: 0,
        failed: 0,
      }));
    }

    setCards(mappedCards);
    setRecords(mappedRecords);
    setSelectedProcessId((prev) => prev ?? mappedCards[0]?.processId ?? null);
  }, [resultData, processList]);

  const loading = queryLoading;
  const error = queryError ? getErrorMessage(queryError, "Unable to load cumulative dashboard.") : "";

  const recordsForSelectedProcess = useMemo(() => {
    if (!selectedProcessId) return [];
    return records.filter((item) => item.processId === selectedProcessId);
  }, [records, selectedProcessId]);

  const suggestions = useMemo(() => {
    if (!search.trim()) return [];
    const q = search.toLowerCase();
    return recordsForSelectedProcess.filter((item) => item.phone.toLowerCase().includes(q)).slice(0, 5);
  }, [recordsForSelectedProcess, search]);

  const filtered = useMemo(() => {
    const source = recordsForSelectedProcess;
    if (!search.trim()) return source;
    const q = search.toLowerCase();
    return source.filter((item) => item.phone.toLowerCase().includes(q));
  }, [recordsForSelectedProcess, search]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    const mult = sortDir === "asc" ? 1 : -1;
    arr.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "phone") cmp = a.phone.localeCompare(b.phone, undefined, { sensitivity: "base" });
      else if (sortKey === "status") cmp = a.status.localeCompare(b.status, undefined, { sensitivity: "base" });
      else if (sortKey === "count") cmp = a.cumulativeCount - b.cumulativeCount;
      else cmp = new Date(a.lastUpdatedRaw).getTime() - new Date(b.lastUpdatedRaw).getTime();
      return mult * cmp;
    });
    return arr;
  }, [filtered, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const paginated = sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const startItem = sorted.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, sorted.length);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
    setCurrentPage(1);
  };

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (suggestionRef.current && !suggestionRef.current.contains(e.target as Node)) setShowSuggestions(false);
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 dark:from-gray-950 dark:via-gray-900 dark:to-slate-900 overflow-x-hidden">
      <Sidebar isCollapsed={isCollapsed} toggleSidebar={() => setIsCollapsed((p) => !p)} />
      <div className={`flex-1 transition-all duration-300 ${isCollapsed ? "pl-0 md:pl-[72px]" : "pl-0 md:pl-[240px]"}`}>
        <Navbar toggleSidebar={() => setIsCollapsed((p) => !p)} />

        <main className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8">
          {/* Hero Header */}
          <div className="mb-8 rounded-2xl bg-gradient-to-br from-[#2C71F6] via-[#1d4ed8] to-[#1e3a8a] dark:from-[#2563eb] dark:via-[#1d4ed8] dark:to-[#1e3a8a] p-8 shadow-xl shadow-blue-500/15 dark:shadow-blue-900/20">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm">
                <ClipboardList className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Cumulative Results</h1>
                <p className="mt-1 text-indigo-100 text-sm">Track results across all processes in real-time</p>
              </div>
            </div>
          </div>

          {loading && (
            <div className="mb-6 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/30 px-4 py-3 text-sm text-indigo-800 dark:text-indigo-200">
              Loading cumulative dashboard...
            </div>
          )}
          {error && (
            <div className="mb-6 rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {/* Process Cards */}
          <div className="mb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {cards.map((card) => (
              <div
                key={card.processId}
                onClick={() => setSelectedProcessId(card.processId)}
                className={`rounded-2xl border-2 p-5 bg-white dark:bg-gray-900 shadow-sm cursor-pointer transition-all ${
                  selectedProcessId === card.processId
                    ? "border-indigo-500 dark:border-indigo-500 bg-indigo-50/30 dark:bg-indigo-950/20"
                    : "border-gray-200 dark:border-gray-700 hover:border-indigo-300 dark:hover:border-indigo-700"
                }`}
              >
                <div className="flex items-center gap-3 mb-4">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold ${initialStyle(card.name)}`}>
                    {card.name.trim().charAt(0).toUpperCase()}
                  </div>
                  <span className="font-semibold text-gray-900 dark:text-white">{card.name}</span>
                </div>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between text-gray-600 dark:text-gray-400">
                    <span>Total Check</span>
                    <span className="font-medium text-gray-900 dark:text-white">{card.totalChecks}</span>
                  </div>
                  <div className="flex justify-between text-gray-600 dark:text-gray-400">
                    <span>Verified</span>
                    <span className="font-medium text-emerald-600 dark:text-emerald-400">{card.verified}</span>
                  </div>
                  <div className="flex justify-between text-gray-600 dark:text-gray-400">
                    <span>Pending</span>
                    <span className="font-medium text-amber-600 dark:text-amber-400">{card.pending}</span>
                  </div>
                  <div className="flex justify-between text-gray-600 dark:text-gray-400">
                    <span>Failed</span>
                    <span className="font-medium text-red-600 dark:text-red-400">{card.failed}</span>
                  </div>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate("/singleprocesscumulativedashboard", {
                      state: { selectedProcess: card.name, processId: card.processId },
                    });
                  }}
                  className="mt-4 w-full h-10 rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 flex items-center justify-center gap-2"
                >
                  Open <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Unique Numbers Table */}
          <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 px-6 py-4 border-b border-gray-200 dark:border-gray-700 bg-gray-50/80 dark:bg-gray-800/50">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Last 10 Unique Numbers</h2>
              <div className="relative w-full sm:w-72" ref={suggestionRef}>
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setSelectedPhone("");
                    setShowSuggestions(true);
                    setCurrentPage(1);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      const first = suggestions[0];
                      if (first) {
                        setSearch(first.phone);
                        setSelectedPhone(first.phone);
                        setShowSuggestions(false);
                      }
                    }
                  }}
                  onFocus={() => setShowSuggestions(true)}
                  placeholder="Search by phone number..."
                  className="h-10 w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-900 pl-9 pr-3 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                {showSuggestions && suggestions.length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-1 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-xl z-20 py-1">
                    {suggestions.map((item) => (
                      <button
                        key={`${item.phone}-${item.processId}`}
                        onClick={() => {
                          setSearch(item.phone);
                          setSelectedPhone(item.phone);
                          setShowSuggestions(false);
                        }}
                        className="block w-full text-left px-4 py-2.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800"
                      >
                        {item.phone}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-[700px] w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/80">
                    <th className="px-6 py-4 text-left font-medium text-gray-500 dark:text-gray-400 w-12">#</th>
                    <th className="px-6 py-4 text-left">
                      <button type="button" onClick={() => toggleSort("phone")} className="flex items-center gap-1 font-medium text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white">
                        Phone Number {sortKey === "phone" ? (sortDir === "asc" ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />) : null}
                      </button>
                    </th>
                    <th className="px-6 py-4 text-left">
                      <button type="button" onClick={() => toggleSort("status")} className="flex items-center gap-1 font-medium text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white">
                        Result Status {sortKey === "status" ? (sortDir === "asc" ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />) : null}
                      </button>
                    </th>
                    <th className="px-6 py-4 text-left">
                      <button type="button" onClick={() => toggleSort("count")} className="flex items-center gap-1 font-medium text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white">
                        Cumulative Count {sortKey === "count" ? (sortDir === "asc" ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />) : null}
                      </button>
                    </th>
                    <th className="px-6 py-4 text-left">
                      <button type="button" onClick={() => toggleSort("updated")} className="flex items-center gap-1 font-medium text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white">
                        Last Updated {sortKey === "updated" ? (sortDir === "asc" ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />) : null}
                      </button>
                    </th>
                    <th className="px-6 py-4 text-left font-medium text-gray-500 dark:text-gray-400">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {paginated.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-16 text-center text-gray-500 dark:text-gray-400">
                        No records available.
                      </td>
                    </tr>
                  ) : (
                    paginated.map((row, index) => (
                      <tr key={`${row.phone}-${index}`} className="hover:bg-gray-50/80 dark:hover:bg-gray-800/50">
                        <td className="px-6 py-4 text-gray-500 dark:text-gray-400">{(currentPage - 1) * pageSize + index + 1}</td>
                        <td className="px-6 py-4">
                          <button
                            onClick={() =>
                              navigate("/singlephonecumulativedashboard", {
                                state: {
                                  phoneNumber: String(row.phone || "").replace(/\D/g, ""),
                                  processId: row.processId,
                                },
                              })
                            }
                            className={`inline-flex items-center h-9 px-4 rounded-lg border text-sm font-medium transition-colors ${
                              selectedPhone === row.phone || (search.trim() && row.phone.toLowerCase().includes(search.trim().toLowerCase()))
                                ? "border-indigo-500 text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/30"
                                : "border-gray-200 dark:border-gray-600 text-gray-900 dark:text-white hover:bg-gray-50 dark:hover:bg-gray-800"
                            }`}
                          >
                            {row.phone}
                          </button>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-medium ${statusStyles[row.status]}`}>
                            {row.status.charAt(0).toUpperCase() + row.status.slice(1)}
                          </span>
                        </td>
                        <td className="px-6 py-4 font-medium text-gray-900 dark:text-white">{row.cumulativeCount}</td>
                        <td className="px-6 py-4 text-gray-600 dark:text-gray-400">{formatRelativeTime(row.lastUpdated)}</td>
                        <td className="px-6 py-4">
                          <button
                            onClick={() =>
                              navigate("/singlephonecumulativedashboard", {
                                state: {
                                  phoneNumber: String(row.phone || "").replace(/\D/g, ""),
                                  processId: row.processId,
                                },
                              })
                            }
                            className="inline-flex h-9 items-center gap-1 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white hover:bg-indigo-700"
                          >
                            Open <ChevronRight className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {sorted.length > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 px-6 py-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/30">
                <div className="flex items-center gap-4">
                  <span className="text-sm text-gray-500 dark:text-gray-400">
                    Showing {startItem}–{endItem} of {sorted.length}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-500 dark:text-gray-400">Per page</span>
                    <select
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(Number(e.target.value));
                        setCurrentPage(1);
                      }}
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
                    className="h-9 rounded-lg border border-gray-200 dark:border-gray-600 px-3 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                    {currentPage} / {totalPages}
                  </span>
                  <button
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage >= totalPages}
                    className="h-9 rounded-lg border border-gray-200 dark:border-gray-600 px-3 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40"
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

export default Allprocesscumulativdashboard;
