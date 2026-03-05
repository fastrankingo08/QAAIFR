/**
 * API Configuration
 * Centralized base URL and path helpers for all API calls.
 * Uses VITE_API_BASE_URL in production; empty in dev for Vite proxy.
 */
const getBaseUrl = (): string => {
  const env = import.meta.env.VITE_API_BASE_URL;
  if (env && typeof env === "string" && env.trim()) {
    return env.replace(/\/+$/, "");
  }
  if (import.meta.env.DEV) {
    return ""; // Empty = relative URLs, Vite proxy intercepts /api
  }
  return "https://qa.fastranking.cloud";
};

export const API_BASE_URL = getBaseUrl();

/** Build full API URL from path (handles dev proxy) */
export const apiUrl = (path: string): string => {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return API_BASE_URL ? `${API_BASE_URL}${normalized}` : normalized;
};

/** API path constants - single source of truth */
export const API_PATHS = {
  auth: {
    login: "/api/v1/auth/login",
    logout: "/api/v1/auth/logout",
    refresh: "/api/v1/auth/refresh",
    refreshToken: "/api/v1/auth/refresh-token",
    forgotPassword: "/api/v1/auth/forgot-password",
    resetPassword: "/api/v1/auth/reset-password",
    resendVerification: "/api/v1/auth/resend-verification",
    verifyEmail: "/api/v1/auth/verify-email",
  },
  dashboard: "/api/v1/dashboard",
  processes: {
    list: "/api/v1/processes",
    create: "/api/v1/processes",
    simple: "/api/v1/simple/processes",
  },
  batches: {
    list: "/api/v1/batches",
    byUuid: (uuid: string) => `/api/v1/batches/uuid/${encodeURIComponent(uuid)}`,
  },
  files: {
    upload: "/api/v1/files/upload",
    byUuid: (uuid: string) => `/api/v1/files/uuid/${encodeURIComponent(uuid)}`,
    qaResult: (id: string) => `/api/v1/files/uuid/${encodeURIComponent(id)}/qa-result`,
    qaResultById: (id: string) => `/api/v1/files/${encodeURIComponent(id)}/qa-result`,
    stream: (uuid: string) => `/api/v1/files/uuid/${encodeURIComponent(uuid)}/stream`,
    byIdentifier: (id: string) => `/api/v1/files/${encodeURIComponent(id)}`,
  },
  transcription: {
    result: (id: string) => `/api/v1/transcription/result/${encodeURIComponent(id)}`,
  },
  qa: {
    jobs: "/api/v1/qa/jobs",
    jobRetry: (id: string | number) => `/api/v1/qa/jobs/${encodeURIComponent(String(id))}/retry`,
  },
  users: {
    list: "/api/v1/users",
    invite: "/api/v1/users/invite",
  },
  cumulative: {
    overall: (limit?: number) =>
      limit != null ? `/api/v1/cumulative/dashboard/overall?limit=${limit}` : "/api/v1/cumulative/dashboard/overall",
    process: (processId: number) => `/api/v1/cumulative/dashboard/process/${processId}`,
    phone: (phone: string) => `/api/v1/cumulative/phone/${encodeURIComponent(phone)}`,
  },
} as const;
