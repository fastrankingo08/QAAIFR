/**
 * Error extraction for RTK Query - consistent error handling across app
 */
import type { FetchBaseQueryError } from "@reduxjs/toolkit/query";
import type { SerializedError } from "@reduxjs/toolkit";

export type ApiError = FetchBaseQueryError | SerializedError | undefined;

export const getErrorMessage = (error: ApiError, fallback = "Something went wrong"): string => {
  if (!error) return fallback;
  if ("status" in error && "data" in error) {
    const data = (error as FetchBaseQueryError).data;
    if (typeof data === "object" && data && "message" in data && typeof (data as { message: string }).message === "string") {
      return (data as { message: string }).message;
    }
    if (typeof data === "object" && data && "detail" in data) {
      const d = (data as { detail: string | { message?: string } }).detail;
      if (typeof d === "string") return d;
      if (d && typeof d === "object" && typeof d.message === "string") return d.message;
    }
    if (typeof data === "string") return data;
    if ((error as FetchBaseQueryError).status === 401) return "Session expired. Please sign in again.";
    if ((error as FetchBaseQueryError).status === 404) return "Not found.";
    if ((error as FetchBaseQueryError).status >= 500) return "Server error. Please try again later.";
  }
  if ("message" in error && typeof (error as SerializedError).message === "string") {
    return (error as SerializedError).message;
  }
  return fallback;
};
