/**
 * Process utilities - Re-exports from API layer for backward compatibility.
 * Prefer importing from "@/api" directly.
 */
import {
  getProcesses,
  clearProcessCache,
  type ProcessItem,
} from "../api/processes.api";

export type { ProcessItem };
export const clearProcessListCache = clearProcessCache;
export const getCachedProcessList = getProcesses;
