/**
 * QA API - QA jobs list and retry
 */
import { apiUrl, API_PATHS } from "./config";
import { fetchWithAuth } from "./client";

export interface QaJob {
  id: number;
  public_uuid?: string;
  file_id?: number;
  file_uuid?: string;
  filename?: string;
  original_filename?: string;
  status: string;
  qa_score?: number | null;
  process_name?: string;
  batch_name?: string;
  batch_uuid?: string;
  created_at?: string;
  completed_at?: string;
}

/** List QA jobs */
export const listQaJobs = async (): Promise<{
  ok: boolean;
  data?: QaJob[];
  detail?: string;
}> => {
  const res = await fetchWithAuth(apiUrl(API_PATHS.qa.jobs), {
    method: "GET",
    headers: { accept: "application/json" },
  });

  if (!res) return { ok: false, detail: "No response" };
  const data = await res.json();

  if (!res.ok) {
    return {
      ok: false,
      detail: typeof data?.detail === "string" ? data.detail : "Failed to load QA jobs",
    };
  }

  const list = Array.isArray(data)
    ? data
    : Array.isArray(data?.jobs)
      ? data.jobs
      : Array.isArray(data?.items)
        ? data.items
        : [];
  return { ok: true, data: list as QaJob[] };
};

/** Retry a failed QA job */
export const retryQaJob = async (
  jobId: string | number
): Promise<{ ok: boolean; data?: QaJob; detail?: string }> => {
  const url = apiUrl(API_PATHS.qa.jobRetry(jobId));
  const res = await fetchWithAuth(url, {
    method: "POST",
    headers: { accept: "application/json" },
  });

  if (!res) return { ok: false, detail: "No response" };
  const data = await res.json();

  if (!res.ok) {
    return {
      ok: false,
      detail: typeof data?.detail === "string" ? data.detail : "Retry failed",
    };
  }

  return { ok: true, data: data as QaJob };
};
