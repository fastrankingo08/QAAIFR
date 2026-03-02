/**
 * Auth utilities - Re-exports from API layer for backward compatibility.
 * Prefer importing from "@/api" directly.
 */
import type { NavigateFunction } from "react-router-dom";
import {
  fetchWithAuth,
  getValidAccessToken,
  refreshAccessToken,
  redirectToLogin as apiRedirectToLogin,
} from "../api/client";

export const redirectToLogin = (navigate?: NavigateFunction) =>
  apiRedirectToLogin(navigate);

export { getValidAccessToken, refreshAccessToken };

/** @deprecated Use fetchWithAuth from api/client */
export const fetchWithAuthRetry = fetchWithAuth;
