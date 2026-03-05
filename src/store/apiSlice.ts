/**
 * RTK Query API - Centralized endpoints with caching and tags
 */
import { createApi } from "@reduxjs/toolkit/query/react";
import { baseQueryWithReauth } from "./baseQuery";

export interface ProcessItem {
  id?: number;
  process_id?: number;
  name: string;
  process_name?: string;
  description?: string;
  process_type?: string;
  status?: string;
  batches_count?: number;
  files_count?: number;
  owner_id?: number;
  owner_name?: string;
  manager_user_id?: number;
  manager_name?: string;
  stats_card?: {
    batches?: number;
    files_total?: number;
    processed?: number;
    pending?: number;
    failed?: number;
    in_progress?: number;
    breakout?: {
      processed_pct?: number;
      pending_pct?: number;
      failed_pct?: number;
      in_progress_pct?: number;
    };
  };
  is_active?: boolean;
}

export interface RecentBatchItem {
  public_uuid: string;
  name: string;
  status: string;
  total_files: number;
  process_name: string;
  created_at: string;
}

export interface AlertItem {
  type: "storage_warning" | "pending_backlog" | "high_rework";
  process_id?: number;
  process_name?: string;
  message: string;
  value?: number;
  severity?: "info" | "warning" | "critical";
}

export interface PeriodComparison {
  files_change_percent?: number;
  quality_change_percent?: number;
  rework_change_percent?: number;
}

export interface DashboardResponse {
  user?: {
    id: number;
    public_uuid: string;
    email: string;
    first_name: string;
    last_name: string;
    role: string;
    last_login: string | null;
  };
  overview?: {
    total_files: number;
    unique_files: number;
    completed_files: number;
    pending_files: number;
    failed_files: number;
    total_batches: number;
    total_qa_jobs: number;
    completed_qa_jobs: number;
    pending_qa_jobs: number;
    failed_qa_jobs: number;
    average_quality_score: number;
    storage_used_gb: number;
    storage_limit_gb: number | null;
    duplicate_files_count?: number;
    throughput_today?: number;
    throughput_yesterday?: number;
    avg_processing_time_minutes?: number;
  };
  graph_data?: Record<string, unknown>;
  process_distribution?: Array<{
    process_id: number;
    process_uuid?: string;
    process_name: string;
    process_type: string;
    is_active: boolean;
    total_files: number;
    total_batches: number;
    completed_files: number;
    pending_files: number;
    failed_files: number;
    total_qa_jobs: number;
    completed_qa_jobs: number;
    pending_qa_jobs: number;
    failed_qa_jobs: number;
    average_quality_score: number;
    last_activity: string;
    avg_time_minutes?: number;
    last_batch_at?: string;
  }>;
  accessible_processes?: Array<{
    id: number;
    name: string;
    description?: string;
    process_type?: string;
    is_active?: boolean;
  }>;
  recent_batches?: RecentBatchItem[];
  alerts?: AlertItem[];
  comparison?: PeriodComparison;
}

export interface BatchItem {
  public_uuid: string;
  name: string;
  status: string;
  total_files: number;
  process_name: string;
  creator_name?: string;
  creator_email?: string;
  created_at: string;
}

export interface BatchDetailResponse {
  public_uuid: string;
  name: string;
  status: string;
  total_files: number;
  process_name: string;
  created_at: string;
  files_by_status?: Record<string, number>;
  files?: Array<{
    id?: number;
    file_id?: number;
    public_uuid: string;
    filename: string;
    original_filename?: string;
    original_name?: string;
    status: string;
    created_at: string;
  }>;
}

export interface QaJob {
  id: number;
  public_uuid?: string;
  file_id?: number;
  file_uuid?: string;
  filename?: string;
  original_filename?: string;
  status: string;
  qa_score?: number | null;
  process_name?: string;
  batch_name?: string;
  batch_uuid?: string;
  created_at?: string;
  completed_at?: string;
}

export interface CumulativeOverallPayload {
  processes?: Array<{
    process_id: number;
    process_name: string;
    process_description?: string;
    total_unique?: number;
    verified?: number;
    pending?: number;
    failed?: number;
    total_checks?: number;
  }>;
  recent_unique_numbers?: Array<{
    phone_number: string;
    process_id: number;
    process_name: string;
    result_status: string;
    cumulative_count?: number;
    last_updated: string;
  }>;
}

export interface CumulativeProcessResponse {
  process?: { id: number; name: string; [key: string]: unknown };
  statistics?: Record<string, unknown>;
  kpi_cards?: Record<string, unknown>[];
  batch_info?: Record<string, unknown>;
  checklist_cumulative?: Array<Record<string, unknown>>;
  graph_data?: { status_distribution_pie?: Array<{ name: string; value: number }> };
  [key: string]: unknown;
}

const TAG = {
  Processes: "Processes",
  Dashboard: "Dashboard",
  Batches: "Batches",
  BatchDetail: "BatchDetail",
  QaJobs: "QaJobs",
  Cumulative: "Cumulative",
  File: "File",
} as const;

export const api = createApi({
  reducerPath: "api",
  baseQuery: baseQueryWithReauth,
  tagTypes: Object.values(TAG),
  keepUnusedDataFor: 60,
  refetchOnMountOrArgChange: 30,
  refetchOnReconnect: true,
  endpoints: (builder) => ({
    getProcesses: builder.query<ProcessItem[], void>({
      query: () => "/api/v1/processes",
      providesTags: [TAG.Processes],
      transformResponse: (raw: unknown) => {
        if (Array.isArray(raw)) {
          return raw
            .filter((x: unknown) => x && typeof (x as ProcessItem).name === "string")
            .map((x: unknown) => {
              const p = x as ProcessItem & { owner?: { id?: number; name?: string }; manager_user?: { id?: number; name?: string } };
              const owner = p.owner;
              const managerUser = p.manager_user;
              return {
                id: p.id ?? (typeof (p as { process_id?: number }).process_id === "number" ? (p as { process_id: number }).process_id : undefined),
                process_id: (p as { process_id?: number }).process_id,
                name: p.name,
                process_name: (p as { process_name?: string }).process_name,
                process_type: p.process_type,
                description: p.description,
                status: p.status,
                batches_count: (p as { batches_count?: number }).batches_count,
                files_count: (p as { files_count?: number }).files_count,
                owner_id: p.owner_id ?? owner?.id,
                owner_name: p.owner_name ?? owner?.name,
                manager_user_id: p.manager_user_id ?? managerUser?.id,
                manager_name: p.manager_name ?? managerUser?.name,
                stats_card: p.stats_card,
                is_active: p.is_active,
              };
            });
        }
        const paged = raw as { processes?: Array<Record<string, unknown>> };
        if (Array.isArray(paged?.processes)) {
          return paged.processes
            .filter((x) => x && typeof x.name === "string")
            .map((p) => {
              const owner = p.owner as { id?: number; name?: string } | undefined;
              const managerUser = p.manager_user as { id?: number; name?: string } | undefined;
              return {
              id: typeof p.id === "number" ? p.id : typeof p.process_id === "number" ? p.process_id : undefined,
              process_id: typeof p.process_id === "number" ? p.process_id : undefined,
              name: String(p.name ?? ""),
              process_name: typeof p.process_name === "string" ? p.process_name : undefined,
              process_type: typeof p.process_type === "string" ? p.process_type : undefined,
              description: typeof p.description === "string" ? p.description : undefined,
              status: typeof p.status === "string" ? p.status : undefined,
              batches_count: typeof p.batches_count === "number" ? p.batches_count : undefined,
              files_count: typeof p.files_count === "number" ? p.files_count : undefined,
              owner_id: typeof p.owner_id === "number" ? p.owner_id : owner?.id,
              owner_name: typeof p.owner_name === "string" ? p.owner_name : owner?.name,
              manager_user_id: typeof p.manager_user_id === "number" ? p.manager_user_id : managerUser?.id,
              manager_name: typeof p.manager_name === "string" ? p.manager_name : managerUser?.name,
              stats_card: typeof p.stats_card === "object" && p.stats_card != null ? (p.stats_card as ProcessItem["stats_card"]) : undefined,
              is_active:
                typeof p.is_active === "boolean"
                  ? p.is_active
                  : typeof p.status === "string"
                    ? p.status.toLowerCase() === "active"
                    : undefined,
            };
            });
        }
        const d = raw as { accessible_processes?: Array<Record<string, unknown>> };
        return (d?.accessible_processes ?? []).map((p) => {
          const owner = p.owner as { id?: number; name?: string } | undefined;
          const managerUser = p.manager_user as { id?: number; name?: string } | undefined;
          return {
            id: p.id as number,
            name: String(p.name ?? ""),
            is_active: p.is_active as boolean | undefined,
            owner_id: (p.owner_id as number) ?? owner?.id,
            owner_name: (p.owner_name as string) ?? owner?.name,
            manager_user_id: (p.manager_user_id as number) ?? managerUser?.id,
            manager_name: (p.manager_name as string) ?? managerUser?.name,
          };
        });
      },
      transformErrorResponse: (res) => ({
        status: res.status,
        data: res.data,
        message: typeof (res.data as { detail?: string })?.detail === "string"
          ? (res.data as { detail: string }).detail
          : "Failed to load processes",
      }),
    }),

    getProcessFull: builder.query<Record<string, unknown>, string | number>({
      query: (id) => `/api/v1/processes/${encodeURIComponent(String(id))}/full`,
      providesTags: (_, id) => [{ type: TAG.Processes, id: String(id) }],
    }),

    getUsers: builder.query<Array<{ id: number; name?: string; email?: string }>, void>({
      query: () => "/api/v1/users",
      transformResponse: (raw: unknown) => {
        const data = raw as { users?: Array<{ id?: number; user_id?: number; name?: string; email?: string; full_name?: string }> };
        const list = Array.isArray(data?.users) ? data.users : Array.isArray(raw) ? (raw as Array<{ id?: number; user_id?: number; name?: string; email?: string; full_name?: string }>) : [];
        return list.map((u) => ({
          id: u.id ?? u.user_id ?? 0,
          name: u.name ?? u.full_name ?? u.email ?? `User ${u.id ?? u.user_id}`,
          email: u.email ?? "",
        }));
      },
    }),

    getProcessesFromDashboard: builder.query<ProcessItem[], void>({
      query: () => "/api/v1/dashboard",
      providesTags: [TAG.Processes],
      transformResponse: (raw: unknown) => {
        const data = raw as { accessible_processes?: ProcessItem[] };
        const arr = data?.accessible_processes ?? [];
        return arr.map((p) => ({ id: p.id, name: p.name, is_active: p.is_active }));
      },
    }),

    createProcess: builder.mutation<
      { process_id?: number; id?: number; name?: string; [key: string]: unknown },
      { name: string; description?: string; process_type?: string; config?: Record<string, unknown> }
    >({
      query: (body) => ({
        url: "/api/v1/processes",
        method: "POST",
        body,
      }),
      invalidatesTags: [TAG.Processes, TAG.Dashboard],
      transformErrorResponse: (res) => {
        const data = res.data as { detail?: string; message?: string } | undefined;
        const msg = typeof data?.detail === "string" ? data.detail : typeof data?.message === "string" ? data.message : "Failed to create process";
        return { status: res.status, data: res.data, message: msg };
      },
    }),

    getDashboard: builder.query<DashboardResponse, { date_filter?: string; start_date?: string; end_date?: string } | void>({
      query: (params) => {
        const p = new URLSearchParams();
        if (params?.date_filter) p.set("date_filter", params.date_filter);
        if (params?.start_date) p.set("start_date", params.start_date);
        if (params?.end_date) p.set("end_date", params.end_date);
        const q = p.toString();
        return { url: `/api/v1/dashboard${q ? `?${q}` : ""}` };
      },
      providesTags: [TAG.Dashboard],
      transformErrorResponse: (res) => ({
        status: res.status,
        data: res.data,
        message: typeof (res.data as { detail?: string })?.detail === "string"
          ? (res.data as { detail: string }).detail
          : "Failed to load dashboard",
      }),
    }),

    listBatches: builder.query<BatchItem[], { process_id?: number } | void>({
      query: (params) => {
        const p = new URLSearchParams();
        if (params?.process_id != null) p.set("process_id", String(params.process_id));
        const q = p.toString();
        return { url: `/api/v1/batches${q ? `?${q}` : ""}` };
      },
      providesTags: (result) =>
        result
          ? [...result.map((b) => ({ type: TAG.BatchDetail as const, id: b.public_uuid })), TAG.Batches]
          : [TAG.Batches],
      transformResponse: (raw: unknown) => {
        const arr = Array.isArray(raw) ? raw : (raw as { items?: BatchItem[] })?.items ?? (raw as { batches?: BatchItem[] })?.batches ?? [];
        return arr as BatchItem[];
      },
      transformErrorResponse: (res) => ({
        status: res.status,
        data: res.data,
        message: typeof (res.data as { detail?: string })?.detail === "string"
          ? (res.data as { detail: string }).detail
          : "Failed to load batches",
      }),
    }),

    getBatchByUuid: builder.query<BatchDetailResponse, string>({
      query: (uuid) => `/api/v1/batches/uuid/${encodeURIComponent(uuid)}`,
      providesTags: (_result, _err, uuid) => [{ type: TAG.BatchDetail, id: uuid }],
      transformErrorResponse: (res) => ({
        status: res.status,
        data: res.data,
        message: typeof (res.data as { detail?: string })?.detail === "string"
          ? (res.data as { detail: string }).detail
          : "Failed to load batch",
      }),
    }),

    listQaJobs: builder.query<QaJob[], void>({
      query: () => "/api/v1/qa/jobs",
      providesTags: [TAG.QaJobs],
      transformResponse: (raw: unknown) => {
        const arr = Array.isArray(raw)
          ? raw
          : (raw as { jobs?: QaJob[] })?.jobs ?? (raw as { items?: QaJob[] })?.items ?? [];
        return arr as QaJob[];
      },
      transformErrorResponse: (res) => ({
        status: res.status,
        data: res.data,
        message: typeof (res.data as { detail?: string })?.detail === "string"
          ? (res.data as { detail: string }).detail
          : "Failed to load QA jobs",
      }),
    }),

    retryQaJob: builder.mutation<QaJob, string | number>({
      query: (jobIdentifier) => ({
        url: `/api/v1/qa/jobs/${encodeURIComponent(String(jobIdentifier))}/retry`,
        method: "POST",
      }),
      invalidatesTags: [TAG.QaJobs],
      transformErrorResponse: (res) => {
        const data = res.data as { detail?: string; message?: string } | undefined;
        const msg = typeof data?.detail === "string" ? data.detail : typeof data?.message === "string" ? data.message : "Retry failed";
        return { status: res.status, data: res.data, message: msg };
      },
    }),

    getCumulativeOverall: builder.query<CumulativeOverallPayload, number | void>({
      query: (limit = 10) => `/api/v1/cumulative/dashboard/overall?limit=${limit ?? 10}`,
      providesTags: [TAG.Cumulative],
      transformResponse: (raw: unknown) => {
        const d = raw as Record<string, unknown>;
        if (d && typeof d === "object" && !Array.isArray(d)) {
          return {
            processes: (d.processes ?? d.items ?? []) as CumulativeOverallPayload["processes"],
            recent_unique_numbers: (d.recent_unique_numbers ?? []) as CumulativeOverallPayload["recent_unique_numbers"],
          };
        }
        return { processes: [], recent_unique_numbers: [] };
      },
      transformErrorResponse: (res) => ({
        status: res.status,
        data: res.data,
        message: typeof (res.data as { detail?: string })?.detail === "string"
          ? (res.data as { detail: string }).detail
          : "Failed to load cumulative dashboard",
      }),
    }),

    getCumulativeProcess: builder.query<CumulativeProcessResponse, number>({
      query: (processId) => `/api/v1/cumulative/dashboard/process/${processId}`,
      providesTags: (_r, _e, id) => [{ type: TAG.Cumulative, id: `process-${id}` }],
      transformErrorResponse: (res) => ({
        status: res.status,
        data: res.data,
        message: typeof (res.data as { detail?: string })?.detail === "string"
          ? (res.data as { detail: string }).detail
          : "Failed to load process dashboard",
      }),
    }),

    getCumulativePhone: builder.query<Record<string, unknown>, { phone: string; process_id?: number }>({
      query: ({ phone, process_id }) => {
        const p = new URLSearchParams();
        if (process_id != null) p.set("process_id", String(process_id));
        const q = p.toString();
        return { url: `/api/v1/cumulative/phone/${encodeURIComponent(phone)}${q ? `?${q}` : ""}` };
      },
      providesTags: (_r, _e, { phone }) => [{ type: TAG.Cumulative, id: `phone-${phone}` }],
      transformErrorResponse: (res) => ({
        status: res.status,
        data: res.data,
        message: typeof (res.data as { detail?: string })?.detail === "string"
          ? (res.data as { detail: string }).detail
          : "Failed to load phone dashboard",
      }),
    }),

    getFileQaResult: builder.query<Record<string, unknown>, string>({
      query: (identifier) => {
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identifier);
        const path = isUuid
          ? `/api/v1/files/uuid/${encodeURIComponent(identifier)}/qa-result`
          : `/api/v1/files/${encodeURIComponent(identifier)}/qa-result`;
        return path;
      },
      providesTags: (_r, _e, id) => [{ type: TAG.File, id }],
      transformErrorResponse: (res) => ({
        status: res.status,
        data: res.data,
        message: typeof (res.data as { detail?: string })?.detail === "string"
          ? (res.data as { detail: string }).detail
          : "Failed to load QA result",
      }),
    }),

    getTranscription: builder.query<string, string>({
      query: (id) => `/api/v1/transcription/result/${encodeURIComponent(id)}`,
      transformResponse: (raw: unknown) => {
        const d = raw as Record<string, unknown>;
        return String(d?.content ?? d?.transcription ?? d?.data ?? "");
      },
      transformErrorResponse: (res) => ({
        status: res.status,
        data: res.data,
        message: "Transcription not available",
      }),
    }),
  }),
});

export const {
  useGetProcessesQuery,
  useGetProcessFullQuery,
  useGetUsersQuery,
  useGetProcessesFromDashboardQuery,
  useCreateProcessMutation,
  useGetDashboardQuery,
  useListBatchesQuery,
  useGetBatchByUuidQuery,
  useListQaJobsQuery,
  useRetryQaJobMutation,
  useGetCumulativeOverallQuery,
  useGetCumulativeProcessQuery,
  useGetCumulativePhoneQuery,
  useGetFileQaResultQuery,
  useGetTranscriptionQuery,
} = api;
