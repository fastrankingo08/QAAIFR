/**
 * Cumulative Dashboard API - Overall, process, phone stats
 */
import { apiUrl, API_PATHS } from "./config";
import { fetchWithAuth } from "./client";

export interface CumulativeOverallItem {
  process_id?: number;
  process_name?: string;
  phone_number?: string;
  total_files?: number;
  [key: string]: unknown;
}

export interface CumulativeProcessResponse {
  process?: { id: number; name: string; [key: string]: unknown };
  statistics?: Record<string, unknown>;
  kpi_cards?: Record<string, unknown>[];
  batch_info?: Record<string, unknown>;
  checklist_cumulative?: Array<Record<string, unknown>>;
  graph_data?: { status_distribution_pie?: Array<{ name: string; value: number }> };
  [key: string]: unknown;
}

/** Get overall cumulative dashboard */
export const getCumulativeOverall = async (
  limit = 10
): Promise<{ ok: boolean; data?: CumulativeOverallItem[]; detail?: string }> => {
  const path = API_PATHS.cumulative.overall(limit);
  const res = await fetchWithAuth(apiUrl(path), {
    method: "GET",
    headers: { accept: "application/json" },
  });

  if (!res) return { ok: false, detail: "No response" };
  const data = await res.json();

  if (!res.ok) {
    return {
      ok: false,
      detail: typeof data?.detail === "string" ? data.detail : data?.detail?.message || "Failed to load cumulative dashboard",
    };
  }

  const payload =
    typeof data === "object" && data !== null && !Array.isArray(data)
      ? (data as { processes?: CumulativeOverallItem[]; recent_unique_numbers?: unknown[] })
      : { processes: data?.processes ?? data?.items ?? [], recent_unique_numbers: [] };
  return { ok: true, data: payload };
};

/** Get cumulative dashboard for a process */
export const getCumulativeProcess = async (
  processId: number
): Promise<{ ok: boolean; data?: CumulativeProcessResponse; detail?: string }> => {
  const url = apiUrl(API_PATHS.cumulative.process(processId));
  const res = await fetchWithAuth(url, {
    method: "GET",
    headers: { accept: "application/json" },
  });

  if (!res) return { ok: false, detail: "No response" };
  const data = await res.json();

  if (!res.ok) {
    const err = data as { detail?: string | { message?: string } };
    return {
      ok: false,
      detail: typeof err?.detail === "string" ? err.detail : err?.detail?.message || "Failed to load process dashboard",
    };
  }

  return { ok: true, data: data as CumulativeProcessResponse };
};

/** Get cumulative dashboard for a phone number */
export const getCumulativePhone = async (
  phoneNumber: string,
  query?: { start_date?: string; end_date?: string; process_id?: number }
): Promise<{ ok: boolean; data?: Record<string, unknown>; detail?: string }> => {
  const params = new URLSearchParams();
  if (query?.start_date) params.set("start_date", query.start_date);
  if (query?.end_date) params.set("end_date", query.end_date);
  if (query?.process_id != null) params.set("process_id", String(query.process_id));
  const qs = params.toString() ? `?${params.toString()}` : "";

  const url = apiUrl(API_PATHS.cumulative.phone(phoneNumber) + qs);
  const res = await fetchWithAuth(url, {
    method: "GET",
    headers: { accept: "application/json" },
  });

  if (!res) return { ok: false, detail: "No response" };
  const data = await res.json();

  if (!res.ok) {
    return {
      ok: false,
      detail: typeof data?.detail === "string" ? data.detail : data?.detail?.message || "Failed to load phone dashboard",
    };
  }

  return { ok: true, data };
};
