/**
 * RTK Query base query with auth token and 401 retry (token refresh)
 */
import type { BaseQueryFn, FetchArgs, FetchBaseQueryError } from "@reduxjs/toolkit/query";
import { fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import { API_BASE_URL } from "../api/config";
import { refreshAccessToken, redirectToLogin } from "../api/client";

const getToken = (): string => {
  const raw = localStorage.getItem("auth_token") || localStorage.getItem("access_token") || "";
  return raw.replace(/^Bearer\s+/i, "").trim();
};

const setToken = (token: string): void => {
  localStorage.setItem("access_token", token);
  localStorage.setItem("auth_token", token);
};

const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_BASE_URL || "",
  prepareHeaders: (headers) => {
    const token = getToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);
    headers.set("Accept", "application/json");
    return headers;
  },
  credentials: "include",
});

export const baseQueryWithReauth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  const fetchArgs = typeof args === "string" ? { url: args } : args;
  let result = await rawBaseQuery(fetchArgs, api, extraOptions);

  if (result.error && result.error.status === 401) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      setToken(refreshed);
      result = await rawBaseQuery(fetchArgs, api, extraOptions);
    }
    if (result.error && result.error.status === 401) {
      redirectToLogin();
    }
  }

  return result;
};
