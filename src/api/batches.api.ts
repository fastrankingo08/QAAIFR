/**
 * Batches API - List batches, get batch by UUID
 */
import { apiUrl, API_PATHS } from "./config";
import { fetchWithAuth } from "./client";

export interface BatchItem {
  public_uuid: string;
  name: string;
  status: string;
  total_files: number;
  process_name: string;
  creator_name?: string;
  creator_email?: string;
  created_at: string;
}

export interface BatchDetailResponse {
  public_uuid: string;
  name: string;
  status: string;
  total_files: number;
  process_name: string;
  created_at: string;
  files_by_status?: {
    pending?: number;
    processing?: number;
    completed?: number;
    failed?: number;
  };
  files?: Array<{
    id?: number;
    file_id?: number;
    public_uuid: string;
    filename: string;
    original_filename?: string;
    original_name?: string;
    status: string;
    created_at: string;
  }>;
}

export interface BatchesQuery {
  process_id?: number;
  skip?: number;
  limit?: number;
}

/** List batches with optional process filter */
export const listBatches = async (
  query?: BatchesQuery
): Promise<{ ok: boolean; data?: BatchItem[]; detail?: string }> => {
  const params = new URLSearchParams();
  if (query?.process_id != null) params.set("process_id", String(query.process_id));
  if (query?.skip != null) params.set("skip", String(query.skip));
  if (query?.limit != null) params.set("limit", String(query.limit));

  const url = params.toString()
    ? `${apiUrl(API_PATHS.batches.list)}?${params.toString()}`
    : apiUrl(API_PATHS.batches.list);

  const res = await fetchWithAuth(url, { method: "GET", headers: { accept: "application/json" } });

  if (!res) return { ok: false, detail: "No response" };
  const data = await res.json();

  if (!res.ok) {
    return {
      ok: false,
      detail: typeof data?.detail === "string" ? data.detail : data?.detail?.message || "Failed to load batches",
    };
  }

  const list = Array.isArray(data) ? data : data?.items ?? data?.batches ?? [];
  return { ok: true, data: list as BatchItem[] };
};

/** Get batch by UUID with retries (for async batch creation) */
export const getBatchByUuid = async (
  batchUuid: string,
  retries = 5
): Promise<{ ok: boolean; data?: BatchDetailResponse; detail?: string }> => {
  const url = apiUrl(API_PATHS.batches.byUuid(batchUuid));

  for (let i = 0; i < retries; i++) {
    const res = await fetchWithAuth(url, { method: "GET", headers: { accept: "application/json" } });
    if (!res) return { ok: false, detail: "No response" };

    const data = await res.json();

    if (res.ok) return { ok: true, data: data as BatchDetailResponse };
    if (res.status === 404 || res.status === 409) {
      await new Promise((r) => setTimeout(r, 1000));
      continue;
    }

    return {
      ok: false,
      detail: typeof data?.detail === "string" ? data.detail : data?.detail?.message || "Failed to load batch",
    };
  }

  return { ok: false, detail: "Failed to load batch after retries" };
};
