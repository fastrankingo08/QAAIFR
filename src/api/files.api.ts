/**
 * Files API - Upload, QA result, stream, transcription
 */
import { apiUrl, API_PATHS } from "./config";
import { fetchWithAuth, getValidAccessToken } from "./client";

export interface UploadResult {
  success: boolean;
  error?: string;
  batch_uuid?: string;
  batch_uuids?: string[];
}

/** Upload files with progress callback */
export const uploadFiles = (
  files: File[],
  processId: number | string,
  onProgress: (progress: number) => void
): Promise<UploadResult> => {
  return new Promise(async (resolve) => {
    const token = await getValidAccessToken();
    if (!token) {
      resolve({ success: false, error: "Authentication required" });
      return;
    }

    const xhr = new XMLHttpRequest();
    const formData = new FormData();
    files.forEach((f) => formData.append("files", f));
    formData.append("process_id", String(processId));
    formData.append("new_batch", "1");

    xhr.upload.addEventListener("progress", (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    });

    xhr.addEventListener("load", () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const data = JSON.parse(xhr.responseText);
          let batchUuid = "";
          const batchUuids: string[] = [];
          if (Array.isArray(data)) {
            (data as Array<{ batch_uuid?: string; batchUuid?: string }>).forEach((item) => {
              const id = (item?.batch_uuid || item?.batchUuid || "").trim();
              if (id && !batchUuids.includes(id)) batchUuids.push(id);
            });
            batchUuid = batchUuids[0] || "";
          } else if (data?.batch_uuid) {
            batchUuid = data.batch_uuid;
          } else if (data?.batchUuid) {
            batchUuid = data.batchUuid;
          }
          if (batchUuid && !batchUuids.includes(batchUuid)) batchUuids.push(batchUuid);
          resolve({ success: true, batch_uuid: batchUuid, batch_uuids: batchUuids });
        } catch {
          resolve({ success: true });
        }
      } else {
        let err = "Upload failed";
        try {
          const d = JSON.parse(xhr.responseText);
          err =
            typeof d?.detail === "string"
              ? d.detail
              : d?.detail?.message || `Upload failed (${xhr.status})`;
        } catch {
          err = `Upload failed (${xhr.status})`;
        }
        resolve({ success: false, error: err });
      }
    });

    xhr.addEventListener("error", () => resolve({ success: false, error: "Network error" }));
    xhr.addEventListener("timeout", () => resolve({ success: false, error: "Upload timed out" }));

    xhr.open("POST", apiUrl(API_PATHS.files.upload));
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.withCredentials = true;
    xhr.send(formData);
  });
};

export interface QaResultResponse {
  file_uuid?: string;
  ai_result?: string;
  final_result?: string | null;
  audio_file_path?: string;
  [key: string]: unknown;
}

/** Get QA result for file (by UUID or ID) */
export const getQaResult = async (
  identifier: string
): Promise<{ ok: boolean; data?: QaResultResponse; detail?: string }> => {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identifier);
  const urls = isUuid
    ? [apiUrl(API_PATHS.files.qaResult(identifier)), apiUrl(API_PATHS.files.qaResultById(identifier))]
    : [apiUrl(API_PATHS.files.qaResultById(identifier))];

  let lastDetail = "Unable to load QA result.";
  for (const url of urls) {
    const res = await fetchWithAuth(url, { method: "GET", headers: { accept: "application/json" } });
    if (!res) continue;
    const raw = await res.json();
    if (res.ok) {
      const data = raw as Record<string, unknown>;
      const payload = (data?.data ?? data?.result ?? data) as Record<string, unknown> | null;
      const source = payload && typeof payload === "object" ? payload : data;
      const aiVal = source?.ai_result ?? source?.aiResult ?? data?.ai_result;
      const finalVal = source?.final_result ?? source?.finalResult ?? data?.final_result;
      return {
        ok: true,
        data: {
          ...(data as QaResultResponse),
          ai_result: typeof aiVal === "string" ? aiVal : "",
          final_result: finalVal != null ? String(finalVal) : null,
        },
      };
    }
    lastDetail =
      typeof raw?.detail === "string" ? raw.detail : raw?.detail?.message || lastDetail;
  }
  return { ok: false, detail: lastDetail };
};

/** Get file details by UUID or ID */
export const getFile = async (
  identifier: string
): Promise<{ ok: boolean; data?: Record<string, unknown>; detail?: string }> => {
  const url = apiUrl(API_PATHS.files.byIdentifier(identifier));
  const res = await fetchWithAuth(url, { method: "GET", headers: { accept: "application/json" } });
  if (!res) return { ok: false, detail: "No response" };
  const data = await res.json();
  if (!res.ok) {
    return {
      ok: false,
      detail: typeof data?.detail === "string" ? data.detail : data?.detail?.message || "Failed to load file",
    };
  }
  return { ok: true, data };
};

/** Get transcription for file */
export const getTranscription = async (
  identifier: string
): Promise<{ ok: boolean; content?: string; detail?: string }> => {
  const url = apiUrl(API_PATHS.transcription.result(identifier));
  const res = await fetchWithAuth(url, { method: "GET", headers: { accept: "application/json" } });
  if (!res) return { ok: false, detail: "No response" };
  const data = await res.json();
  if (!res.ok) {
    return {
      ok: false,
      detail: typeof data?.detail === "string" ? data.detail : "Transcription not available",
    };
  }
  const content = data?.content ?? data?.transcription ?? data?.data ?? (typeof data === "string" ? data : "");
  return { ok: true, content: String(content || "") };
};

/** Get audio stream URL - fetches blob and returns object URL */
export const getAudioStreamUrl = async (
  uuid: string,
  fallbackPaths?: string[]
): Promise<{ ok: boolean; url?: string; detail?: string }> => {
  const candidates = [
    apiUrl(API_PATHS.files.stream(uuid)),
    ...(fallbackPaths || []).map((p) => (p.startsWith("http") ? p : apiUrl(p))),
  ];

  for (const streamUrl of candidates) {
    try {
      const res = await fetchWithAuth(streamUrl, {
        method: "GET",
        headers: { accept: "audio/mpeg, audio/*, */*" },
      });
      if (!res?.ok) continue;
      const blob = await res.blob();
      if (blob.size < 100) continue;
      return { ok: true, url: URL.createObjectURL(blob) };
    } catch {
      continue;
    }
  }
  return { ok: false, detail: "Unable to load audio stream" };
};
