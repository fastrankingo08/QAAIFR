/**
 * Dashboard API - Main dashboard stats and overview
 */
import { apiUrl, API_PATHS } from "./config";
import { fetchWithAuth } from "./client";

export interface RecentBatchItem {
  public_uuid: string;
  name: string;
  status: string;
  total_files: number;
  process_name: string;
  created_at: string;
}

export interface AlertItem {
  type: "storage_warning" | "pending_backlog" | "high_rework";
  process_id?: number;
  process_name?: string;
  message: string;
  value?: number;
  severity?: "info" | "warning" | "critical";
}

export interface PeriodComparison {
  files_change_percent?: number;
  quality_change_percent?: number;
  rework_change_percent?: number;
}

export interface DashboardResponse {
  user?: {
    id: number;
    public_uuid: string;
    email: string;
    first_name: string;
    last_name: string;
    role: string;
    last_login: string | null;
  };
  overview?: {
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
  graph_data?: Record<string, unknown>;
  process_distribution?: Array<{
    process_id: number;
    process_uuid?: string;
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
  accessible_processes?: Array<{
    id: number;
    name: string;
    description?: string;
    process_type?: string;
    is_active?: boolean;
  }>;
  recent_batches?: RecentBatchItem[];
  alerts?: AlertItem[];
  comparison?: PeriodComparison;
}

export interface DashboardQuery {
  date_filter?: string;
  start_date?: string;
  end_date?: string;
}

/** Get dashboard data with optional date filter */
export const getDashboard = async (
  query?: DashboardQuery
): Promise<{ ok: boolean; data?: DashboardResponse; detail?: string }> => {
  const params = new URLSearchParams();
  if (query?.date_filter) params.set("date_filter", query.date_filter);
  if (query?.start_date) params.set("start_date", query.start_date);
  if (query?.end_date) params.set("end_date", query.end_date);

  const url = params.toString()
    ? `${apiUrl(API_PATHS.dashboard)}?${params.toString()}`
    : apiUrl(API_PATHS.dashboard);

  const res = await fetchWithAuth(url, {
    method: "GET",
    headers: { accept: "application/json" },
  });

  if (!res) return { ok: false, detail: "No response" };
  const data = await res.json();

  if (!res.ok) {
    return {
      ok: false,
      detail: typeof data?.detail === "string" ? data.detail : data?.detail?.message || "Failed to load dashboard",
    };
  }

  return { ok: true, data: data as DashboardResponse };
};
