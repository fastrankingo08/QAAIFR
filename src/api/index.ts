/**
 * API Layer - Production-ready centralized API
 *
 * Usage:
 *   import { api, authApi, dashboardApi, processesApi } from "@/api";
 */

// Config & client (for advanced use)
export { API_BASE_URL, apiUrl, API_PATHS } from "./config";
export {
  fetchWithAuth,
  getValidAccessToken,
  refreshAccessToken,
  redirectToLogin,
} from "./client";

// Auth
export {
  login,
  logout,
  forgotPassword,
  resetPassword,
  resendVerification,
  resolveAuthFromResponse,
  type LoginRequest,
  type AuthTokens,
} from "./auth.api";

// Dashboard
export { getDashboard, type DashboardResponse, type DashboardQuery } from "./dashboard.api";

// Processes
export { getProcesses, clearProcessCache, type ProcessItem } from "./processes.api";

// Batches
export {
  listBatches,
  getBatchByUuid,
  type BatchItem,
  type BatchDetailResponse,
  type BatchesQuery,
} from "./batches.api";

// Files
export {
  uploadFiles,
  getQaResult,
  getFile,
  getTranscription,
  getAudioStreamUrl,
  type UploadResult,
  type QaResultResponse,
} from "./files.api";

// QA
export { listQaJobs, retryQaJob, type QaJob } from "./qa.api";

// Cumulative
export {
  getCumulativeOverall,
  getCumulativeProcess,
  getCumulativePhone,
  type CumulativeOverallItem,
  type CumulativeProcessResponse,
} from "./cumulative.api";
