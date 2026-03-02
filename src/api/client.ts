/**
 * API Client - Authenticated fetch with token refresh
 * Production-ready: centralizes auth, retry, and error handling.
 */
import type { NavigateFunction } from "react-router-dom";
import { apiUrl, API_PATHS } from "./config";

const LOGIN_PATH = "/login";

const getStoredAccessToken = (): string => {
  const raw = localStorage.getItem("auth_token") || localStorage.getItem("access_token") || "";
  return raw.replace(/^Bearer\s+/i, "").trim();
};

const setStoredAccessToken = (token: string): void => {
  localStorage.setItem("access_token", token);
  localStorage.setItem("auth_token", token);
};

const resolveTokenFromPayload = (payload: unknown): string => {
  if (!payload || typeof payload !== "object") return "";
  const data = payload as Record<string, unknown>;
  const keys = ["access_token", "token", "auth_token", "id_token"];
  const direct = keys.map((k) => data[k]).find((v) => typeof v === "string" && (v as string).trim());
  if (direct) return (direct as string).trim();
  for (const key of [data.data, data.tokens, data.result]) {
    if (key && typeof key === "object") {
      const inner = key as Record<string, unknown>;
      const t = keys.map((k) => inner[k]).find((v) => typeof v === "string" && (v as string).trim());
      if (t) return (t as string).trim();
    }
  }
  return "";
};

/** Clear auth storage and redirect to login */
export const redirectToLogin = (navigate?: NavigateFunction): void => {
  localStorage.removeItem("auth_token");
  localStorage.removeItem("access_token");
  localStorage.removeItem("refresh_token");
  localStorage.removeItem("token_type");
  localStorage.removeItem("user_email");
  try {
    sessionStorage.clear();
  } catch {
    /* ignore */
  }
  if (typeof navigate === "function") {
    navigate(LOGIN_PATH);
  } else {
    window.location.href = LOGIN_PATH;
  }
};

/** Refresh access token using refresh_token */
export const refreshAccessToken = async (): Promise<string | null> => {
  const refreshToken = (localStorage.getItem("refresh_token") || "").trim();
  if (!refreshToken) return null;

  const endpoints = [API_PATHS.auth.refreshToken, API_PATHS.auth.refresh];
  for (const path of endpoints) {
    try {
      const res = await fetch(apiUrl(path), {
        method: "POST",
        headers: { "Content-Type": "application/json", accept: "application/json" },
        credentials: "include",
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (!res.ok) continue;
      const data = await res.json();
      const token = resolveTokenFromPayload(data);
      if (token) {
        setStoredAccessToken(token);
        return token;
      }
    } catch {
      /* try next */
    }
  }
  return null;
};

/** Get valid access token (from storage or refresh) */
export const getValidAccessToken = async (): Promise<string | null> => {
  const existing = getStoredAccessToken();
  if (existing) return existing;
  return refreshAccessToken();
};

/** Fetch with auth; retries once on 401 after token refresh */
export const fetchWithAuth = async (
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response | null> => {
  let token = await getValidAccessToken();
  if (!token) return null;

  const makeRequest = (bearer: string) =>
    fetch(input, {
      ...init,
      headers: { ...(init?.headers as Record<string, string>), Authorization: `Bearer ${bearer}` },
      credentials: init?.credentials ?? "include",
    });

  let res = await makeRequest(token);
  if (res.status !== 401) return res;

  const refreshed = await refreshAccessToken();
  if (!refreshed) {
    redirectToLogin();
    return res;
  }

  res = await makeRequest(refreshed);
  if (res.status === 401) redirectToLogin();
  return res;
};
