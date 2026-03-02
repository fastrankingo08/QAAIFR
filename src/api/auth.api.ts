/**
 * Auth API - Login, logout, password reset, verification
 */
import { apiUrl, API_PATHS } from "./config";
import { fetchWithAuth, getValidAccessToken } from "./client";

export interface LoginRequest {
  email: string;
  password: string;
  remember_me?: boolean;
  device_id?: string;
}

export interface AuthTokens {
  token: string;
  tokenType: string;
  refreshToken: string | null;
}

const findTokenDeep = (value: unknown): string | null => {
  if (!value || typeof value !== "object") return null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const t = findTokenDeep(item);
      if (t) return t;
    }
    return null;
  }
  const obj = value as Record<string, unknown>;
  const keys = ["access_token", "token", "access", "jwt", "id_token", "session_token", "auth_token"];
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === "string" && v.trim().length > 10) return v.trim();
  }
  for (const v of Object.values(obj)) {
    const t = findTokenDeep(v);
    if (t) return t;
  }
  return null;
};

const pickString = (obj: Record<string, unknown>, keys: string[]): string | null => {
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return null;
};

export const resolveAuthFromResponse = (data: Record<string, unknown>): AuthTokens => {
  const root = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const dataObj = (root.data as Record<string, unknown>) || {};
  const tokensObj = (root.tokens as Record<string, unknown>) || {};

  const token =
    pickString(root, ["access_token", "token", "access", "jwt", "session_token", "auth_token"]) ||
    pickString(dataObj, ["access_token", "token", "access", "jwt"]) ||
    pickString(tokensObj, ["access_token", "access"]) ||
    findTokenDeep(root) ||
    "";

  const tokenType =
    pickString(root, ["token_type"]) ||
    pickString(dataObj, ["token_type"]) ||
    pickString(tokensObj, ["token_type"]) ||
    "Bearer";

  const refreshToken =
    pickString(root, ["refresh_token"]) ||
    pickString(dataObj, ["refresh_token"]) ||
    pickString(tokensObj, ["refresh_token"]) ||
    null;

  return { token, tokenType, refreshToken: refreshToken || null };
};

/** Login - returns tokens; caller stores in localStorage */
export const login = async (email: string, password: string): Promise<Response> => {
  return fetch(apiUrl(API_PATHS.auth.login), {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      email,
      password,
      remember_me: false,
      device_id: "web-browser",
    }),
  });
};

/** Logout - revoke tokens */
export const logout = async (): Promise<Response> => {
  const token = await getValidAccessToken();
  const refreshToken = localStorage.getItem("refresh_token") || "";
  const res = await fetch(apiUrl(API_PATHS.auth.logout), {
    method: "POST",
    headers: {
      Authorization: token ? `Bearer ${token}` : "",
      "Content-Type": "application/json",
      accept: "application/json",
    },
    credentials: "include",
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  return res;
};

/** Forgot password - send reset email */
export const forgotPassword = async (email: string): Promise<Response> => {
  return fetch(apiUrl(API_PATHS.auth.forgotPassword), {
    method: "POST",
    headers: { "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({ email }),
  });
};

/** Reset password - with reset token from email */
export const resetPassword = async (
  resetToken: string,
  newPassword: string,
  confirmPassword?: string
): Promise<Response> => {
  return fetch(apiUrl(API_PATHS.auth.resetPassword), {
    method: "POST",
    headers: { "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      reset_token: resetToken,
      new_password: newPassword,
      ...(confirmPassword != null && { confirm_password: confirmPassword }),
    }),
  });
};

/** Resend verification email */
export const resendVerification = async (email: string): Promise<Response> => {
  return fetch(apiUrl(API_PATHS.auth.resendVerification), {
    method: "POST",
    headers: { "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({ email }),
  });
};
