/**
 * Processes API - List processes with caching
 */
import { apiUrl, API_PATHS } from "./config";
import { fetchWithAuth } from "./client";

export interface ProcessItem {
  id: number;
  name: string;
  is_active?: boolean;
}

const CACHE_KEY = "process_list_cache_v1";
const CACHE_TTL_MS = 60_000;

let memoryCache: { expiresAt: number; items: ProcessItem[] } | null = null;
let inflightPromise: Promise<ProcessItem[]> | null = null;

const normalize = (items: ProcessItem[]): ProcessItem[] =>
  items
    .filter((item) => typeof item?.id === "number" && typeof item?.name === "string")
    .map((item) => ({ id: item.id, name: item.name, is_active: item.is_active }));

const readStorageCache = (): ProcessItem[] | null => {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { expiresAt?: number; items?: ProcessItem[] };
    if (!parsed?.expiresAt || parsed.expiresAt < Date.now()) return null;
    if (!Array.isArray(parsed.items)) return null;
    return normalize(parsed.items);
  } catch {
    return null;
  }
};

const writeStorageCache = (items: ProcessItem[]): void => {
  try {
    sessionStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ expiresAt: Date.now() + CACHE_TTL_MS, items })
    );
  } catch {
    /* ignore */
  }
};

/** Clear process list cache (e.g. after logout) */
export const clearProcessCache = (): void => {
  memoryCache = null;
  inflightPromise = null;
  try {
    sessionStorage.removeItem(CACHE_KEY);
  } catch {
    /* ignore */
  }
};

/** Get process list - uses simple/processes first, falls back to dashboard */
export const getProcesses = async (): Promise<ProcessItem[]> => {
  if (memoryCache && memoryCache.expiresAt > Date.now()) return memoryCache.items;

  const fromStorage = readStorageCache();
  if (fromStorage) {
    memoryCache = { expiresAt: Date.now() + CACHE_TTL_MS, items: fromStorage };
    return fromStorage;
  }

  if (inflightPromise) return inflightPromise;

  inflightPromise = (async () => {
    const simpleRes = await fetchWithAuth(apiUrl(API_PATHS.processes.simple), {
      method: "GET",
    });
    if (simpleRes?.ok) {
      const data = await simpleRes.json();
      if (Array.isArray(data)) {
        const items = normalize(data as ProcessItem[]);
        memoryCache = { expiresAt: Date.now() + CACHE_TTL_MS, items };
        writeStorageCache(items);
        return items;
      }
    }

    const dashRes = await fetchWithAuth(apiUrl(API_PATHS.dashboard), {
      method: "GET",
    });
    if (dashRes?.ok) {
      const data = await dashRes.json();
      const arr = Array.isArray(data?.accessible_processes)
        ? data.accessible_processes
        : [];
      const items = normalize(arr as ProcessItem[]);
      memoryCache = { expiresAt: Date.now() + CACHE_TTL_MS, items };
      writeStorageCache(items);
      return items;
    }

    return [];
  })();

  try {
    return await inflightPromise;
  } finally {
    inflightPromise = null;
  }
};
