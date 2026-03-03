import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Headphones, FileText, CheckSquare, Mic, Clock, Eye } from "lucide-react";
import Navbar from "../../components/Navbar";
import Sidebar from "../../components/Sidebar";
import { apiUrl, fetchWithAuth } from "../../api";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Cell,
} from "recharts";

interface QaChecklistItem {
  id: string;
  question: string;
  answer: string;
  is_fatal: boolean;
  explanation?: string;
  evidence?: string;
  marks_obtained?: number;
  marks_possible?: number;
}

interface QaResultResponse {
  public_uuid: string;
  qa_job_uuid?: string;
  file_uuid?: string;
  batch_uuid?: string;
  original_filename?: string;
  original_name?: string;
  filename?: string;
  qa_score: number;
  ai_result: string;
  final_result: string | null;
  audio_file_path?: string;
  phone_number?: string;
  call_no?: number | null;
  created_at?: string;
  updated_at?: string;
  final_result_updated_at?: string | null;
  ai_result_detailed_json?: {
    checklist?: QaChecklistItem[];
    scoring?: {
      status?: string;
      checklist_score?: number;
      total_questions?: number;
      failed_items?: string[];
      marks_obtained?: number;
      total_marks?: number;
      qa_percentage?: number;
      fatal_items_count?: number;
    };
    datafields?: Record<string, string | null | undefined>;
  };
  timing_metrics?: {
    transcription?: number;
    analysis?: number;
    db_io?: number;
    total?: number;
  };
  graph_data?: Record<string, unknown>;
}

interface FileStatePayload {
  id: string;
  fileId?: number | null;
  name: string;
  size: string;
  type: string;
  status: string;
  duration: string;
  createdAt: string;
}

interface ApiErrorShape {
  detail?: string | { message?: string };
}

interface FileDetailResponse {
  public_uuid?: string;
  batch_uuid?: string;
  filename?: string;
  original_filename?: string;
  original_name?: string;
  file_size?: number;
  status?: string;
  created_at?: string;
}

interface GraphPoint {
  label: string;
  value: number;
  [key: string]: string | number;
}

interface BarLabelProps {
  x?: number | string;
  y?: number | string;
  width?: number | string;
  height?: number | string;
  value?: any;
  suffix?: string;
  [key: string]: any;
}

const BAR_COLORS = ["#2C71F6"];

const parseNumeric = (value: unknown): number => {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
};

const extractGraphPoints = (value: unknown, fallbackPrefix: string): GraphPoint[] => {
  if (!Array.isArray(value)) return [];

  return value
    .map((item, index) => {
      if (typeof item === "number") {
        return { label: `${fallbackPrefix} ${index + 1}`, value: item };
      }
      if (Array.isArray(item) && item.length >= 2) {
        return {
          label: String(item[0] ?? `${fallbackPrefix} ${index + 1}`),
          value: parseNumeric(item[1]),
        };
      }
      if (item && typeof item === "object") {
        const record = item as Record<string, unknown>;
        const label =
          String(
            record.label ??
            record.name ??
            record.question ??
            record.metric ??
            record.type ??
            record.id ??
            record.category ??
            `${fallbackPrefix} ${index + 1}`
          ) || `${fallbackPrefix} ${index + 1}`;
        const valueNum =
          record.value ??
          record.answer_value ??
          record.yes_percentage ??
          record.time_seconds ??
          record.score ??
          record.percentage ??
          record.count ??
          record.time ??
          record.y ??
          0;
        return {
          label,
          value: parseNumeric(valueNum),
        };
      }
      return null;
    })
    .filter((point): point is GraphPoint => Boolean(point));
};

const toTitleCase = (key: string) =>
  key
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());

const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value.trim()
  );

const formatTime = (seconds: number) =>
  seconds >= 60
    ? `${Math.floor(seconds / 60)}m ${(seconds % 60).toFixed(1)}s`
    : `${seconds.toFixed(2)}s`;

const answerTone = (answer: string) => {
  const normalized = (answer || "").toLowerCase();
  if (normalized === "yes") {
    return "bg-green-50 border-green-200 text-green-900 dark:bg-green-950/20 dark:border-green-800/40 dark:text-green-200";
  }
  if (normalized === "no") {
    return "bg-red-50 border-red-200 text-red-900 dark:bg-red-950/20 dark:border-red-800/40 dark:text-red-200";
  }
  return "bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/20 dark:border-amber-800/40 dark:text-amber-200";
};

const statusTone = (status: string) => {
  const normalized = (status || "").toUpperCase();
  if (normalized === "APPROVED" || normalized === "COMPLETED") {
    return "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300";
  }
  if (normalized === "REJECTED" || normalized === "FAILED") {
    return "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300";
  }
  if (normalized === "REWORK") {
    return "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300";
  }
  return "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300";
};

// ──────────────────────────────────────────────
// Custom label shown AFTER the bar
// ──────────────────────────────────────────────
const CustomBarLabel = (props: BarLabelProps) => {
  const { x: xRaw, y: yRaw, width: widthRaw, height: heightRaw, value, suffix = "" } = props;
  const x = Number(xRaw) || 0;
  const y = Number(yRaw) || 0;
  const width = Number(widthRaw) || 0;
  const height = Number(heightRaw) || 0;

  if (value == null) return null;

  return (
    <text
      x={x + width + 12}
      y={y + height / 2}
      fill="#4B5563"
      fontSize={12}
      fontWeight={500}
      textAnchor="start"
      dominantBaseline="middle"
    >
      {Number(value).toFixed(1)}
      {suffix}
    </text>
  );
};

// ──────────────────────────────────────────────
// Special label for Checklist Performance (tick / cross)
// ──────────────────────────────────────────────
const ChecklistPerformanceLabel = (props: BarLabelProps) => {
  const { x: xRaw, y: yRaw, width: widthRaw, height: heightRaw, value } = props;
  const x = Number(xRaw) || 0;
  const y = Number(yRaw) || 0;
  const width = Number(widthRaw) || 0;
  const height = Number(heightRaw) || 0;

  if (value == null) return null;

  const numeric = Number(value);

  if (numeric === 100) {
    return (
      <text
        x={x + width + 12}
        y={y + height / 2}
        fill="#10B981"
        fontSize={16}
        fontWeight="bold"
        textAnchor="start"
        dominantBaseline="middle"
      >
        ✓
      </text>
    );
  }

  if (numeric === 0) {
    return (
      <text
        x={x + width + 12}
        y={y + height / 2}
        fill="#EF4444"
        fontSize={16}
        fontWeight="bold"
        textAnchor="start"
        dominantBaseline="middle"
      >
        ✗
      </text>
    );
  }

  return (
    <text
      x={x + width + 12}
      y={y + height / 2}
      fill="#4B5563"
      fontSize={12}
      fontWeight={500}
      textAnchor="start"
      dominantBaseline="middle"
    >
      {numeric.toFixed(0)}%
    </text>
  );
};

const CustomBarChart = ({
  title,
  points,
  suffix = "",
  isChecklist = false,
}: {
  title: string;
  points: GraphPoint[];
  suffix?: string;
  isChecklist?: boolean;
}) => {
  const chartHeight = isChecklist
    ? Math.max(200, points.length * 45 + 80)
    : Math.max(390, points.length * 52 + 100);
  const innerHeight = chartHeight - 60;
  const isScrollableChecklist = isChecklist && points.length > 6;

  return (
    <div
      className={`bg-white dark:bg-gray-900 rounded-2xl shadow-xl border border-gray-200/80 dark:border-gray-800 p-6 sm:p-8 overflow-hidden min-w-0 ring-1 ring-black/5 dark:ring-white/5 ${isScrollableChecklist ? "flex flex-col max-h-[440px]" : ""}`}
      style={!isScrollableChecklist ? { height: `${chartHeight}px` } : undefined}
    >
      <h3 className="text-base font-bold text-gray-900 dark:text-gray-100 mb-4 pb-3 border-b-2 border-gray-200 dark:border-gray-700 flex-shrink-0">{title}</h3>
      {points.length === 0 ? (
        <div
          className="flex items-center justify-center text-gray-400 dark:text-gray-500 text-sm flex-1 min-h-[140px]"
        >
          No data available
        </div>
      ) : isScrollableChecklist ? (
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden pr-1">
          <div className="w-full min-w-0" style={{ height: `${innerHeight}px` }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={points}
                layout="vertical"
                margin={{ left: 10, right: 72, top: 5, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#E5E7EB" />
                <XAxis type="number" hide domain={[0, "dataMax + 20"]} />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={140}
                  tick={{ fontSize: 11, fill: "#4B5563" }}
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                />
                <Bar
                  dataKey="value"
                  radius={[0, 6, 6, 0]}
                  barSize={18}
                  label={(props) => (
                    <ChecklistPerformanceLabel {...props} />
                  )}
                >
                  {points.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={BAR_COLORS[index % BAR_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : (
        <div className="w-full overflow-hidden min-w-0" style={{ height: `310px` }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={points}
              layout="vertical"
              margin={{ left: 10, right: 72, top: 5, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#E5E7EB" />
              <XAxis type="number" hide domain={[0, "dataMax + 20"]} />
              <YAxis
                type="category"
                dataKey="label"
                width={140}
                tick={{ fontSize: 11, fill: "#4B5563" }}
                axisLine={false}
                tickLine={false}
                interval={0}
              />
              {/* Tooltip removed intentionally */}

              <Bar
                dataKey="value"
                radius={[0, 6, 6, 0]}
                barSize={18}
                label={(props) =>
                  isChecklist ? (
                    <ChecklistPerformanceLabel {...props} />
                  ) : (
                    <CustomBarLabel {...props} suffix={suffix} />
                  )
                }
              >
                {points.map((_, index) => (
                  <Cell key={`cell-${index}`} fill={BAR_COLORS[index % BAR_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};

const SingleFileResult = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { fileUuid } = useParams();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [qaResult, setQaResult] = useState<QaResultResponse | null>(null);
  const [resolvedFileUuid, setResolvedFileUuid] = useState("");
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioError, setAudioError] = useState("");
  const [audioUrl, setAudioUrl] = useState("");
  const [fileDetails, setFileDetails] = useState<FileDetailResponse | null>(null);
  const [transcription, setTranscription] = useState<string>("");
  const [transcriptionLoading, setTranscriptionLoading] = useState(false);
  const [transcriptionError, setTranscriptionError] = useState("");

  const toggleSidebar = () => setIsCollapsed((prev) => !prev);
  const navStateFile = (location.state?.file as FileStatePayload | undefined) || null;

  const identifierCandidates = useMemo(() => {
    const values = [fileUuid, navStateFile?.fileId, navStateFile?.id].filter(
      (item): item is string | number => item !== undefined && item !== null && `${item}`.trim() !== ""
    );
    const unique = new Set<string>();
    values.forEach((value) => unique.add(String(value).trim()));
    return Array.from(unique);
  }, [fileUuid, navStateFile?.fileId, navStateFile?.id]);


  useEffect(() => {
    const loadQaResult = async () => {
      setLoading(true);
      setError("");

      if (identifierCandidates.length === 0) {
        setError("File identifier is missing.");
        setLoading(false);
        return;
      }

      let lastMessage = "Unable to load QA result.";
      try {
        for (const identifier of identifierCandidates) {
          const normalizedIdentifier = String(identifier).trim();
          const endpointCandidates = isUuid(normalizedIdentifier)
            ? [
              apiUrl(`/api/v1/files/uuid/${encodeURIComponent(normalizedIdentifier)}/qa-result`),
              apiUrl(`/api/v1/files/${encodeURIComponent(normalizedIdentifier)}/qa-result`),
            ]
            : [apiUrl(`/api/v1/files/${encodeURIComponent(normalizedIdentifier)}/qa-result`)];

          for (const endpoint of endpointCandidates) {
            const response = await fetchWithAuth(endpoint, {
              method: "GET",
              headers: {
                accept: "application/json",
              },
            });

            if (!response) return;

            const raw = (await response.json()) as any;
            if (response.ok) {
              const data = raw as Record<string, unknown>;
              const payload = (data?.data ?? data?.result ?? data) as Record<string, unknown> | null;
              const source = payload && typeof payload === "object" ? payload : data;
              const base = data as unknown as QaResultResponse;
              const aiVal = source?.ai_result ?? source?.aiResult ?? data?.ai_result ?? base?.ai_result;
              const finalVal = source?.final_result ?? source?.finalResult ?? data?.final_result ?? base?.final_result;
              const successData: QaResultResponse = {
                ...base,
                ai_result: typeof aiVal === "string" ? aiVal : (base?.ai_result ?? ""),
                final_result: finalVal !== undefined && finalVal !== null ? String(finalVal) : (base?.final_result ?? null),
              };
              console.log(`QA Result (${identifier}) ai_result:`, successData.ai_result, "final_result:", successData.final_result);
              setQaResult(successData);
              if (isUuid(normalizedIdentifier)) {
                setResolvedFileUuid(normalizedIdentifier);
              } else if (successData.file_uuid && isUuid(successData.file_uuid)) {
                setResolvedFileUuid(successData.file_uuid);
              }
              setLoading(false);
              return;
            }

            const err = raw as ApiErrorShape;
            lastMessage =
              typeof err.detail === "string"
                ? err.detail
                : err.detail?.message || `Failed to load QA result for file ${identifier}.`;
          }
        }
        setError(lastMessage);
      } catch (err) {
        console.error("Single file QA API error:", err);
        setError("Unable to load single file QA result.");
      } finally {
        setLoading(false);
      }
    };

    loadQaResult();
  }, [identifierCandidates, navigate]);

  useEffect(() => {
    const loadFileDetails = async () => {
      for (const identifier of identifierCandidates) {
        const normalized = String(identifier).trim();
        const endpoints: string[] = isUuid(normalized)
          ? [apiUrl(`/api/v1/files/uuid/${encodeURIComponent(normalized)}`)]
          : [apiUrl(`/api/v1/files/${encodeURIComponent(normalized)}`)];

        for (const url of endpoints) {
          try {
            const res = await fetchWithAuth(url, {
              method: "GET",
              headers: { accept: "application/json" },
            });
            if (res && res.ok) {
              const data = (await res.json()) as FileDetailResponse;
              setFileDetails(data);
              return;
            }
          } catch {
            // continue to next endpoint
          }
        }
      }
    };

    loadFileDetails();
  }, [identifierCandidates]);

  const loadTranscriptionOnClick = useCallback(async () => {
    if (identifierCandidates.length === 0) {
      setTranscriptionError("No file identifier available.");
      return;
    }
    setTranscriptionLoading(true);
    setTranscriptionError("");
    setTranscription("");
    try {
      const response = await fetchWithAuth(apiUrl(`/api/v1/transcription/result/${identifierCandidates[0]}`), {
        method: "GET",
        headers: { accept: "application/json" },
      });
      if (response && response.ok) {
        const data = await response.json();
        const transcriptText = data?.content ?? data?.transcription ?? data?.data ?? (typeof data === "string" ? data : "");
        setTranscription(transcriptText);
      } else {
        setTranscriptionError("Transcription not available for this file.");
      }
    } catch (err) {
      console.error("Transcription API error:", err);
      setTranscriptionError("Failed to load transcription.");
    } finally {
      setTranscriptionLoading(false);
    }
  }, [identifierCandidates]);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const loadAudioStream = useCallback(async () => {
    if (!qaResult) return;
    setAudioError("");
    setAudioLoading(true);

    try {
      const candidates: string[] = [];

      // 1. PRIMARY: audio_file_path from the QA result API response.
      // This is the most reliable source — use it directly.
      if (qaResult.audio_file_path) {
        let path = qaResult.audio_file_path;
        // Normalize to a relative API path if server returns a full path
        if (!path.startsWith("http")) {
          // Already a relative path like /api/v1/files/uuid/.../stream
          candidates.push(path);
        } else {
          candidates.push(path);
        }
      }

      // 2. SECONDARY: Use UUIDs we know about to construct candidates
      // Extract UUID from audio_file_path if possible
      let uuidFromPath: string | null = null;
      if (qaResult.audio_file_path) {
        const uuidMatch = qaResult.audio_file_path.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
        if (uuidMatch) uuidFromPath = uuidMatch[0];
      }

      const fileUuidToUse = uuidFromPath || qaResult.file_uuid || resolvedFileUuid;
      const navUuid = (navStateFile?.id && isUuid(String(navStateFile.id))) ? String(navStateFile.id) : null;
      const allUuids = Array.from(new Set([fileUuidToUse, navUuid].filter(Boolean) as string[]));

      for (const uuid of allUuids) {
        if (isUuid(uuid)) {
          candidates.push(`/api/v1/files/uuid/${uuid}/stream`);
          candidates.push(`/api/v1/files/${uuid}/stream`);
          candidates.push(`/api/v1/files/stream/${uuid}`);
        }
      }

      // Deduplicate candidates
      const uniqueCandidates = Array.from(new Set(candidates.filter(Boolean)));

      if (uniqueCandidates.length === 0) {
        setAudioError("No audio source available for this file.");
        return;
      }

      let lastStreamError = "Unable to load audio stream.";
      let success = false;

      for (const streamPath of uniqueCandidates) {
        const streamUrl = streamPath.startsWith("http") ? streamPath : apiUrl(streamPath);
        console.log(`Trying audio candidate: ${streamUrl}`);

        try {
          const response = await fetchWithAuth(streamUrl, {
            method: "GET",
            headers: {
              accept: "audio/mpeg, audio/*, */*",
            },
          });

          if (!response) continue;
          if (!response.ok) {
            const errText = await response.text().catch(() => "Not Found");
            console.warn(`Audio candidate failed (${response.status}): ${streamUrl}`, errText);
            lastStreamError = errText || `HTTP ${response.status}`;
            continue;
          }

          const blob = await response.blob();
          if (blob.size < 100) {
            console.warn(`Audio blob too small (${blob.size} bytes): ${streamUrl}`);
            continue;
          }

          if (audioUrl) URL.revokeObjectURL(audioUrl);
          const objectUrl = URL.createObjectURL(blob);
          setAudioUrl(objectUrl);
          success = true;
          break;
        } catch (innerErr) {
          console.error(`Error fetching audio from ${streamUrl}:`, innerErr);
        }
      }

      if (!success) {
        setAudioError(lastStreamError);
      }
    } catch (streamErr) {
      console.error("Audio stream exception:", streamErr);
      setAudioError("Unable to load audio stream.");
    } finally {
      setAudioLoading(false);
    }
  }, [qaResult, resolvedFileUuid, navStateFile?.id, navStateFile?.fileId, audioUrl]);


  const checklist = useMemo(() => qaResult?.ai_result_detailed_json?.checklist || [], [qaResult]);
  const scoring = qaResult?.ai_result_detailed_json?.scoring;

  const callSummary = useMemo(() => {
    const df = qaResult?.ai_result_detailed_json?.datafields;
    if (!df) return null;
    const normKey = (s: string) => s.toLowerCase().replace(/[\s_-]/g, "");
    const keyToOrig: Record<string, string> = {};
    Object.keys(df).forEach((k) => { keyToOrig[normKey(k)] = k; });
    for (const k of ["ai_summary", "call_summary", "summary"]) {
      const v = df[k];
      if (v != null && v !== "") return v;
      const orig = keyToOrig[normKey(k)];
      if (orig) { const v2 = df[orig]; if (v2 != null && v2 !== "") return v2; }
    }
    return null;
  }, [qaResult?.ai_result_detailed_json?.datafields]);
  const totalQuestions = scoring?.total_questions || checklist.length || 0;

  const graphData = useMemo(() => qaResult?.graph_data || {}, [qaResult?.graph_data]);

  const checklistPerformance = useMemo(() => {
    const fromApi = extractGraphPoints(graphData.checklist_performance_bar, "Question");
    if (fromApi.length > 0) {
      return fromApi.map((point) => ({
        label: point.label,
        value: point.value <= 1 ? point.value * 100 : point.value,
      }));
    }
    return checklist.map((item) => ({
      label: item.question,
      value: item.answer.toLowerCase() === "yes" ? 100 : item.answer.toLowerCase() === "partial" ? 50 : 0,
    }));
  }, [graphData.checklist_performance_bar, checklist]);

  /* 
  const statusComparison = useMemo(() => {
    const fromApi = extractGraphPoints(
      graphData.status_comparison ?? graphData.status_comparison_bar ?? graphData.ai_final_comparison_bar,
      "Status"
    );
    if (fromApi.length > 0) return fromApi;

    const aiStatus = (qaResult?.ai_result || "").toUpperCase();
    const finalStatus = (qaResult?.final_result || "PENDING").toUpperCase();

    const statusToValue = (status: string) => {
      if (status === "APPROVED") return 100;
      if (status === "REJECTED") return 0;
      return 50;
    };

    return [
      { label: `AI: ${aiStatus}`, value: statusToValue(aiStatus) },
      { label: `Final: ${finalStatus}`, value: statusToValue(finalStatus) },
    ];
  }, [graphData, qaResult]);
  */

  const extraGraphCharts = useMemo(() => {
    const handledKeys = new Set([
      "checklist_performance_bar",
      "score_breakdown",
      "checklist_summary_pie",
      "status_comparison",
      "status_comparison_bar",
      "ai_final_comparison_bar",
      "timing_metrics_bar",
      "fatal_comparison_bar",
    ]);

    return Object.entries(graphData)
      .filter(([key]) => !handledKeys.has(key))
      .map(([key, raw]) => ({
        key,
        title: toTitleCase(key),
        points: extractGraphPoints(raw, "Item"),
      }))
      .filter((item) => item.points.length > 0);
  }, [graphData]);

  const hasMarksData = useMemo(
    () =>
      checklist.some(
        (item) => typeof item.marks_obtained === "number" || typeof item.marks_possible === "number"
      ),
    [checklist]
  );

  const hasEvidenceData = useMemo(
    () => checklist.some((item) => !!item.evidence || !!item.explanation),
    [checklist]
  );

  const fileName =
    fileDetails?.original_filename ||
    fileDetails?.original_name ||
    fileDetails?.filename ||
    navStateFile?.name ||
    qaResult?.original_filename ||
    qaResult?.original_name ||
    qaResult?.filename ||
    "";

  return (
    <div className="flex min-h-screen bg-gradient-to-b from-slate-200 via-slate-100 to-slate-200 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950 overflow-x-hidden">
      <Sidebar isCollapsed={isCollapsed} toggleSidebar={toggleSidebar} />
      <div className={`flex-1 transition-all duration-300 ${isCollapsed ? "pl-0 md:pl-[72px]" : "pl-0 md:pl-[240px]"}`}>
        <Navbar toggleSidebar={toggleSidebar} />

        <main className="px-4 sm:px-6 lg:px-8 py-8 md:py-10 max-w-7xl mx-auto w-full">
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
          >
            <button
              onClick={() => navigate(-1)}
              className="inline-flex items-center gap-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-5 py-3 text-sm font-semibold text-gray-700 dark:text-gray-300 shadow-sm"
            >
              <ArrowLeft size={20} strokeWidth={2.5} />
              Back
            </button>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-gray-100 tracking-tight">
              Single File QA Result
            </h1>
          </motion.div>

          {loading && (
            <div className="mb-6 rounded-2xl border border-blue-200 dark:border-blue-800 bg-gradient-to-r from-blue-50 to-blue-100 dark:from-blue-950/40 dark:to-blue-900/30 p-6 text-blue-800 dark:text-blue-200 text-sm font-medium flex items-center gap-3">
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
              Loading QA result...
            </div>
          )}
          {error && (
            <div className="mb-6 rounded-2xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 p-6 text-red-700 dark:text-red-300 text-sm font-medium">
              {error}
            </div>
          )}

          {!loading && qaResult && (
            <>
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] }}
                className="relative overflow-hidden bg-slate-50 dark:bg-gray-800/90 rounded-2xl shadow-xl border border-slate-200 dark:border-gray-700 mb-6 ring-1 ring-slate-200/50 dark:ring-gray-600/30"
              >
                <div className="absolute inset-0 bg-gradient-to-br from-slate-100/90 via-slate-50 to-emerald-50/40 dark:from-gray-800/50 dark:via-gray-800 dark:to-emerald-950/30" />
                <div className="relative flex flex-col p-6 sm:p-8">
                  <div className="flex flex-col lg:flex-row lg:items-stretch lg:gap-8">
                  <div className="min-w-0 flex-1 space-y-4">
                    <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 break-words tracking-tight">
                      {fileName}
                    </h2>
                    {callSummary && (
                      <div className="rounded-xl bg-white/90 dark:bg-gray-800/60 p-4 border border-slate-200 dark:border-gray-600">
                        <div className="text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">Call Summary</div>
                        <div className="text-sm leading-relaxed text-gray-800 dark:text-gray-200 font-medium whitespace-pre-wrap max-h-[120px] overflow-y-auto">
                          {callSummary}
                        </div>
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-4 w-full">
                      {!audioUrl && !audioLoading && !audioError && (
                        <button
                          onClick={loadAudioStream}
                          className="inline-flex items-center gap-3 rounded-xl bg-gradient-to-r from-[#2C71F6] to-[#1d4ed8] text-white px-6 py-4 font-semibold shadow-lg shadow-blue-500/25"
                        >
                          <Headphones className="w-6 h-6" />
                          Listen to Call
                        </button>
                      )}
                      {audioLoading && !audioUrl && (
                        <div className="flex items-center gap-3 rounded-xl bg-slate-100 dark:bg-gray-800 px-6 py-4">
                          <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#2C71F6] border-t-transparent" />
                          <span className="text-sm font-medium text-gray-600 dark:text-gray-400">Loading audio...</span>
                        </div>
                      )}
                      {audioError && (
                        <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50/80 dark:bg-red-950/30 px-4 py-3 text-sm text-red-600 dark:text-red-400 flex items-center gap-2">
                          {audioError}
                          <button onClick={loadAudioStream} className="text-red-700 dark:text-red-300 underline font-medium">
                            Retry
                          </button>
                        </div>
                      )}
                      {audioUrl && (
                        <div className="flex-1 min-w-[280px] rounded-xl bg-slate-50 dark:bg-gray-800/80 p-4 border border-gray-200/80 dark:border-gray-700">
                          <audio className="w-full max-w-full" controls preload="metadata" src={audioUrl}>
                            Your browser does not support the audio element.
                          </audio>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex-shrink-0 flex flex-col sm:flex-row gap-3 sm:gap-4 items-stretch">
                    <div className="rounded-2xl bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-600 text-white p-6 sm:p-8 text-center min-w-[140px] shadow-xl shadow-emerald-500/20">
                      <div className="text-[10px] font-semibold uppercase tracking-widest opacity-90">Quality Score</div>
                      <div className="text-4xl sm:text-5xl font-black mt-2 tracking-tighter">{(qaResult.qa_score || 0).toFixed(0)}%</div>
                    </div>
                    <div className="flex flex-wrap gap-3 sm:flex-col sm:flex-nowrap">
                      {(qaResult?.phone_number != null && qaResult.phone_number !== "") && (
                        <div className="rounded-xl bg-white/90 dark:bg-gray-800/80 px-4 py-3 border border-slate-200 dark:border-gray-600 flex flex-col justify-center min-w-[120px]">
                          <div className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase">Phone Number</div>
                          <div className="mt-1 text-sm font-bold text-gray-900 dark:text-gray-100">{qaResult.phone_number}</div>
                        </div>
                      )}
                      <div className="rounded-xl bg-white/90 dark:bg-gray-800/80 px-4 py-3 border border-slate-200 dark:border-gray-600 flex flex-col justify-center min-w-[120px]">
                        <div className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase">AI Result</div>
                        <span className={`inline-flex mt-1 w-fit rounded-lg px-2.5 py-1 text-xs font-bold ${statusTone(qaResult?.ai_result ?? "")}`}>
                          {qaResult?.ai_result ?? "-"}
                        </span>
                      </div>
                      <div className="rounded-xl bg-white/90 dark:bg-gray-800/80 px-4 py-3 border border-slate-200 dark:border-gray-600 flex flex-col justify-center min-w-[120px]">
                        <div className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase">Final Result</div>
                        <span className={`inline-flex mt-1 w-fit rounded-lg px-2.5 py-1 text-xs font-bold ${statusTone(qaResult?.final_result ?? "PENDING")}`}>
                          {qaResult?.final_result ?? "PENDING"}
                        </span>
                      </div>
                      {qaResult?.call_no != null && (
                        <div className="rounded-xl bg-white/90 dark:bg-gray-800/80 px-4 py-3 border border-slate-200 dark:border-gray-600 flex flex-col justify-center min-w-[120px]">
                          <div className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase">Call No</div>
                          <div className="mt-1 text-sm font-bold text-gray-900 dark:text-gray-100">{String(qaResult.call_no)}</div>
                        </div>
                      )}
                    </div>
                  </div>
                  </div>
                  {(fileDetails?.status != null || (scoring && Array.isArray(scoring.failed_items) && scoring.failed_items.length > 0)) && (
                    <div className="relative mt-6 pt-6 border-t border-slate-200 dark:border-gray-700">
                      <div className="flex flex-wrap gap-4">
                        {fileDetails?.status != null && (
                          <div className="rounded-xl bg-white/80 dark:bg-gray-700/50 p-4 border border-slate-200 dark:border-gray-600/50">
                            <div className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Processing Status</div>
                            <div className="mt-2">
                              <span className={`inline-flex rounded-lg px-3 py-1.5 text-xs font-bold ${statusTone(fileDetails.status)}`}>
                                {fileDetails.status}
                              </span>
                            </div>
                          </div>
                        )}
                        {scoring && Array.isArray(scoring.failed_items) && scoring.failed_items.length > 0 && (
                          <div className="flex-1 min-w-0 rounded-xl bg-red-50/80 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 p-4">
                            <div className="text-[11px] font-bold text-red-700 dark:text-red-400 uppercase tracking-wider">Failed items</div>
                            <div className="mt-2 text-sm font-semibold text-gray-900 dark:text-gray-100">
                              {scoring.failed_items.join(", ")}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>

              {(qaResult?.timing_metrics?.total != null || qaResult?.timing_metrics?.transcription != null || qaResult?.timing_metrics?.analysis != null || qaResult?.timing_metrics?.db_io != null) && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.4, delay: 0.12, ease: "easeOut" }}
                  className="mb-6"
                >
                  <div className="relative overflow-visible rounded-2xl bg-gradient-to-br from-amber-500 via-orange-500 to-rose-500 p-[2px] shadow-xl">
                    <div className="rounded-[14px] bg-slate-50 dark:bg-gray-800/90 p-5 sm:p-6 border border-slate-200/50 dark:border-gray-700/50">
                      <div className="flex flex-col sm:flex-row sm:items-start gap-4 sm:gap-6">
                        <div className="flex items-center gap-3">
                          <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-gradient-to-br from-amber-100 to-orange-100 dark:from-amber-950/50 dark:to-orange-950/50 flex items-center justify-center">
                            <Clock className="w-6 h-6 text-amber-600 dark:text-amber-400" />
                          </div>
                          <div>
                            <div className="text-[11px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider flex items-center gap-1">
                              <span>File Processing Time</span>
                              <span className="relative inline-flex items-center group" aria-label="Processing time info">
                                <Eye className="w-3.5 h-3.5 text-amber-600/80 dark:text-amber-400/80" />
                                <span className="pointer-events-none absolute left-1/2 bottom-full z-20 mb-1 w-56 -translate-x-1/2 rounded-md bg-gray-900 px-2 py-1 text-[10px] normal-case tracking-normal text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100">
                                  This is the total time taken to complete file processing from start to finish.
                                </span>
                              </span>
                            </div>
                            <div className="text-2xl font-black text-gray-900 dark:text-gray-100">
                              {typeof qaResult.timing_metrics.total === "number" ? formatTime(qaResult.timing_metrics.total) : "-"}
                            </div>
                          </div>
                        </div>
                        <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-3 border-t sm:border-t-0 sm:border-l border-slate-200 dark:border-gray-700 pt-4 sm:pt-0 sm:pl-6">
                          {typeof qaResult.timing_metrics.transcription === "number" && (
                            <div className="rounded-lg bg-amber-50/70 dark:bg-amber-950/30 px-3 py-2 border border-amber-100 dark:border-amber-800/30">
                              <div className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 uppercase flex items-center gap-1">
                                <span>Transcription</span>
                                <span className="relative inline-flex items-center group" aria-label="Transcription info">
                                  <Eye className="w-3 h-3 text-amber-600/80 dark:text-amber-400/80" />
                                  <span className="pointer-events-none absolute left-1/2 bottom-full z-20 mb-1 w-52 -translate-x-1/2 rounded-md bg-gray-900 px-2 py-1 text-[10px] normal-case tracking-normal text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100">
                                    This is the time taken to convert audio (or speech) into text.
                                  </span>
                                </span>
                              </div>
                              <div className="text-sm font-bold text-gray-800 dark:text-gray-200">{formatTime(qaResult.timing_metrics.transcription)}</div>
                            </div>
                          )}
                          {typeof qaResult.timing_metrics.analysis === "number" && (
                            <div className="rounded-lg bg-orange-50/70 dark:bg-orange-950/30 px-3 py-2 border border-orange-100 dark:border-orange-800/30">
                              <div className="text-[10px] font-semibold text-orange-600 dark:text-orange-400 uppercase flex items-center gap-1">
                                <span>Analysis</span>
                                <span className="relative inline-flex items-center group" aria-label="Analysis info">
                                  <Eye className="w-3 h-3 text-orange-600/80 dark:text-orange-400/80" />
                                  <span className="pointer-events-none absolute left-1/2 bottom-full z-20 mb-1 w-56 -translate-x-1/2 rounded-md bg-gray-900 px-2 py-1 text-[10px] normal-case tracking-normal text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100">
                                    This is the time taken to process and analyze the transcribed text.
                                  </span>
                                </span>
                              </div>
                              <div className="text-sm font-bold text-gray-800 dark:text-gray-200">{formatTime(qaResult.timing_metrics.analysis)}</div>
                            </div>
                          )}
                          {typeof qaResult.timing_metrics.db_io === "number" && (
                            <div className="rounded-lg bg-rose-50/70 dark:bg-rose-950/30 px-3 py-2 border border-rose-100 dark:border-rose-800/30">
                              <div className="text-[10px] font-semibold text-rose-600 dark:text-rose-400 uppercase flex items-center gap-1">
                                <span>DB I/O</span>
                                <span className="relative inline-flex items-center group" aria-label="DB I/O info">
                                  <Eye className="w-3 h-3 text-rose-600/80 dark:text-rose-400/80" />
                                  <span className="pointer-events-none absolute left-1/2 bottom-full z-20 mb-1 w-44 -translate-x-1/2 rounded-md bg-gray-900 px-2 py-1 text-[10px] normal-case tracking-normal text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100">
                                    It stands for Database Input/Output.
                                  </span>
                                </span>
                              </div>
                              <div className="text-sm font-bold text-gray-800 dark:text-gray-200">{formatTime(qaResult.timing_metrics.db_io)}</div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {qaResult?.ai_result_detailed_json?.datafields && Object.keys(qaResult.ai_result_detailed_json.datafields).length > 0 && (() => {
                const df = qaResult.ai_result_detailed_json!.datafields!;
                const get = (keys: string[]) => {
                  const normKey = (s: string) => s.toLowerCase().replace(/[\s_-]/g, "");
                  const keyToOrig: Record<string, string> = {};
                  Object.keys(df).forEach((k) => { keyToOrig[normKey(k)] = k; });
                  for (const k of keys) {
                    const v = df[k];
                    if (v != null && v !== "") return v;
                    const orig = keyToOrig[normKey(k)];
                    if (orig) { const v2 = df[orig]; if (v2 != null && v2 !== "") return v2; }
                  }
                  return null;
                };
                const callSummary = get(["ai_summary", "call_summary", "summary"]);
                const prospectName = get(["prospect_name", "prospectname"]);
                const prospectEmail = get(["prospect_email", "prospectemail"]);
                const prospectCompany = get(["prospect_company", "prospectcompany", "company"]);
                const outcome = get(["outcome"]);
                const agentName = get(["agent_name", "agentname"]);
                const appointmentDateTime = get(["appointment_date_time", "appointment_datetime", "appointment_date", "appointment_time"]);
                const improvementNeeded = get(["improvement_needed", "improvementneeded", "improvement"]);
                const hasProspect = prospectName || prospectEmail || prospectCompany;
                const hasOutcomeCard = outcome || agentName || appointmentDateTime || improvementNeeded;
                const norm = (k: string) => k.toLowerCase().replace(/[\s_-]/g, "");
                const reservedNorm = new Set([
                  "aisummary", "callsummary", "summary", "prospectname", "prospectemail", "prospectcompany", "company",
                  "outcome", "agentname", "appointmentdatetime", "appointmentdate", "appointmenttime",
                  "improvementneeded", "improvement"
                ]);
                const otherKeys = Object.keys(df).filter((k) => !reservedNorm.has(norm(k)));
                const otherFields = otherKeys
                  .map((k) => ({ key: k, value: df[k] }))
                  .filter((f) => f.value != null && f.value !== "");
                return (
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] }}
                    className="bg-slate-100/80 dark:bg-gray-800/80 rounded-2xl shadow-xl border border-slate-200 dark:border-gray-700 p-6 sm:p-8 mb-6 ring-1 ring-slate-200/50 dark:ring-gray-600/30"
                  >
                    <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-6 pb-4 border-b-2 border-gray-200 dark:border-gray-700 flex items-center gap-2 tracking-tight">
                      <FileText className="w-5 h-5 text-[#2C71F6]" />
                      Call & Outcome Details
                    </h3>
                    <div className="space-y-5">
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                        {hasProspect && (
                          <motion.div
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.3, delay: 0.05, ease: "easeOut" }}
                            className="rounded-xl bg-slate-50 dark:bg-gray-800/60 p-5 border border-gray-100 dark:border-gray-700/50"
                          >
                            <div className="text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-4">Prospect Details</div>
                            <div className="space-y-3">
                              {prospectName && (
                                <div>
                                  <div className="text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase">Prospect Name</div>
                                  <div className="text-sm font-semibold text-gray-900 dark:text-gray-100 mt-0.5">{prospectName}</div>
                                </div>
                              )}
                              {prospectEmail && (
                                <div>
                                  <div className="text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase">Prospect Email</div>
                                  <div className="text-sm font-semibold text-gray-900 dark:text-gray-100 mt-0.5 break-all">{prospectEmail}</div>
                                </div>
                              )}
                              {prospectCompany && (
                                <div>
                                  <div className="text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase">Prospect Company</div>
                                  <div className="text-sm font-semibold text-gray-900 dark:text-gray-100 mt-0.5">{prospectCompany}</div>
                                </div>
                              )}
                            </div>
                          </motion.div>
                        )}
                        {hasOutcomeCard && (
                          <motion.div
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.3, delay: 0.1, ease: "easeOut" }}
                            className="rounded-xl bg-slate-50 dark:bg-gray-800/60 p-5 border border-gray-100 dark:border-gray-700/50"
                          >
                            <div className="text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-4">Outcome & Agent</div>
                            <div className="space-y-3">
                              {outcome && (
                                <div>
                                  <div className="text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase">Outcome</div>
                                  <div className="text-sm font-semibold text-gray-900 dark:text-gray-100 mt-0.5">{outcome}</div>
                                </div>
                              )}
                              {agentName && (
                                <div>
                                  <div className="text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase">Agent Name</div>
                                  <div className="text-sm font-semibold text-gray-900 dark:text-gray-100 mt-0.5">{agentName}</div>
                                </div>
                              )}
                              {appointmentDateTime && (
                                <div>
                                  <div className="text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase">Appointment Date/Time</div>
                                  <div className="text-sm font-semibold text-gray-900 dark:text-gray-100 mt-0.5">{appointmentDateTime}</div>
                                </div>
                              )}
                              {improvementNeeded && (
                                <div>
                                  <div className="text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase">Improvement Needed</div>
                                  <div className="text-sm font-medium text-gray-800 dark:text-gray-200 mt-0.5 leading-relaxed whitespace-pre-wrap">{improvementNeeded}</div>
                                </div>
                              )}
                            </div>
                          </motion.div>
                        )}
                      </div>
                      {otherFields.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                          {otherFields.map(({ key, value }) => {
                            const label = key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
                            const displayValue = String(value);
                            const isLong = displayValue.length > 120;
                            return (
                              <motion.div
                                key={key}
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.3, ease: "easeOut" }}
                                className={isLong ? "sm:col-span-2 lg:col-span-3" : "rounded-xl bg-slate-50 dark:bg-gray-800/60 p-4 border border-gray-100 dark:border-gray-700/50"}
                              >
                                <div className="text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest">{label}</div>
                                <div className={`mt-2 break-words ${isLong ? "text-[15px] leading-relaxed text-gray-800 dark:text-gray-200 font-medium" : "text-sm font-semibold text-gray-900 dark:text-gray-100"}`}>
                                  {displayValue}
                                </div>
                              </motion.div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })()}

              <section className="mb-6">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: 0.2, ease: [0.25, 0.46, 0.45, 0.94] }}
                  className="bg-slate-100/80 dark:bg-gray-800/80 rounded-2xl shadow-xl border border-slate-200 dark:border-gray-700 p-4 sm:p-5 ring-1 ring-slate-200/50 dark:ring-gray-600/30"
                >
                  <h3 className="text-base font-bold text-gray-900 dark:text-gray-100 mb-3 pb-2 border-b border-gray-200 dark:border-gray-700 flex items-center gap-2">
                    <CheckSquare className="w-4 h-4 text-[#2C71F6]" />
                    Checklist Performance (Yes/No)
                  </h3>
                  {checklistPerformance.length === 0 ? (
                    <div className="flex items-center justify-center text-gray-500 dark:text-gray-400 text-xs py-8 rounded-lg bg-slate-50 dark:bg-gray-800/50 border border-dashed border-gray-200 dark:border-gray-700">
                      No data available
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider mb-2">✓ Yes</div>
                        {checklistPerformance.filter((i) => i.value === 100).map((item, index) => (
                          <div key={`yes-${index}`} className="flex items-center justify-between gap-2 py-2 px-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-800/50" title={item.label}>
                            <span className="text-xs font-medium text-gray-900 dark:text-gray-100 truncate">{item.label}</span>
                            <span className="flex-shrink-0 text-sm font-bold text-emerald-600 dark:text-emerald-400">✓</span>
                          </div>
                        ))}
                        {checklistPerformance.filter((i) => i.value === 100).length === 0 && (
                          <div className="text-xs text-gray-500 dark:text-gray-400 py-2 rounded-lg">None</div>
                        )}
                      </div>
                      <div className="space-y-2">
                        <div className="text-xs font-bold text-red-600 dark:text-red-400 uppercase tracking-wider mb-2">✗ No / Not Asked</div>
                        {checklistPerformance.filter((i) => i.value !== 100).map((item, index) => (
                          <div key={`no-${index}`} className="flex items-center justify-between gap-2 py-2 px-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-100 dark:border-red-800/50" title={item.label}>
                            <span className="text-xs font-medium text-gray-900 dark:text-gray-100 truncate">{item.label}</span>
                            <span className="flex-shrink-0 text-sm font-bold text-red-500 dark:text-red-400">✗</span>
                          </div>
                        ))}
                        {checklistPerformance.filter((i) => i.value !== 100).length === 0 && (
                          <div className="text-xs text-gray-500 dark:text-gray-400 py-2 rounded-lg">None</div>
                        )}
                      </div>
                    </div>
                  )}
                </motion.div>
              </section>

              <section className="mb-6">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: 0.25, ease: [0.25, 0.46, 0.45, 0.94] }}
                  className="bg-slate-100/80 dark:bg-gray-800/80 rounded-2xl shadow-xl border border-slate-200 dark:border-gray-700 p-6 sm:p-8 ring-1 ring-slate-200/50 dark:ring-gray-600/30"
                >
                  <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-5 pb-4 border-b-2 border-gray-200 dark:border-gray-700 flex items-center gap-2 tracking-tight">
                    <Mic className="w-5 h-5 text-[#2C71F6]" />
                    Call Transcription
                  </h3>
                  <button
                    onClick={loadTranscriptionOnClick}
                    disabled={transcriptionLoading || identifierCandidates.length === 0}
                    className="inline-flex items-center gap-3 rounded-xl bg-gradient-to-r from-[#2C71F6] to-[#1d4ed8] disabled:opacity-50 disabled:cursor-not-allowed text-white px-5 py-3.5 font-semibold shadow-lg shadow-blue-500/25"
                  >
                    <FileText className="w-5 h-5" />
                    {transcriptionLoading ? "Loading..." : transcription ? "Reload Transcription" : "View Transcription"}
                  </button>
                  {(transcriptionLoading || transcriptionError || transcription) && (
                    <div className="mt-5 rounded-xl bg-slate-50 dark:bg-gray-800/60 p-5 max-h-[400px] overflow-y-auto border border-gray-200/80 dark:border-gray-700">
                      {transcriptionLoading ? (
                        <div className="flex items-center justify-center py-12">
                          <div className="flex flex-col items-center gap-4">
                            <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#2C71F6] border-t-transparent" />
                            <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Loading transcription...</span>
                          </div>
                        </div>
                      ) : transcriptionError ? (
                        <div className="text-sm text-red-600 dark:text-red-400 font-medium"> {transcriptionError}</div>
                      ) : (
                        <div className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap font-medium">
                          {transcription || "No transcription text content found."}
                        </div>
                      )}
                    </div>
                  )}
                </motion.div>
              </section>

              {extraGraphCharts.length > 0 && (
                <section className="mb-6 min-w-0">
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start min-w-0">
                    {extraGraphCharts.map((chart) => (
                      <CustomBarChart key={chart.key} title={chart.title} points={chart.points} />
                    ))}
                  </div>
                </section>
              )}

              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.3, ease: [0.25, 0.46, 0.45, 0.94] }}
                className="bg-slate-100/80 dark:bg-gray-800/80 rounded-2xl shadow-xl border border-slate-200 dark:border-gray-700 p-6 sm:p-8 ring-1 ring-slate-200/50 dark:ring-gray-600/30"
              >
                <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-6 pb-4 border-b-2 border-gray-200 dark:border-gray-700 flex items-center gap-2 tracking-tight">
                  <CheckSquare className="w-5 h-5 text-[#2C71F6]" />
                  {totalQuestions > 0 ? `${totalQuestions}-Point Quality Checklist` : "Quality Checklist"}
                </h3>
                {checklist.length === 0 ? (
                  <div className="text-sm text-gray-500 dark:text-gray-400 py-16 rounded-xl bg-slate-50 dark:bg-gray-800/50 text-center font-medium border border-dashed border-gray-200 dark:border-gray-700">
                    Checklist data is not available in API response.
                  </div>
                ) : (
                  <div className="overflow-auto rounded-xl border-2 border-gray-200 dark:border-gray-700 shadow-inner">
                    <table className="w-full text-sm min-w-[900px]">
                      <thead className="bg-gradient-to-r from-slate-100 to-gray-100 dark:from-gray-800 dark:to-gray-800/80">
                        <tr>
                          <th className="px-6 py-4 text-left font-bold text-gray-900 dark:text-gray-100">Question</th>
                          <th className="px-6 py-4 text-center font-bold text-gray-900 dark:text-gray-100">Answer</th>
                          <th className="px-6 py-4 text-center font-bold text-gray-900 dark:text-gray-100">Fatal</th>
                          {hasMarksData && (
                            <th className="px-6 py-4 text-center font-bold text-gray-900 dark:text-gray-100">Marks</th>
                          )}
                          {hasEvidenceData && (
                            <th className="px-6 py-4 text-left font-bold text-gray-900 dark:text-gray-100">Evidence</th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                        {checklist.map((item) => (
                          <tr key={item.id} className="cursor-default">
                            <td className="px-6 py-4 text-gray-900 dark:text-gray-100 font-medium">
                              {item.question} {item.is_fatal ? <span className="text-red-600 dark:text-red-400 font-bold">[FATAL]</span> : ""}
                            </td>
                            <td className="px-6 py-4 text-center">
                              <span className={`inline-flex rounded-lg px-3 py-1.5 text-xs font-bold border ${answerTone(item.answer)}`}>
                                {(item.answer || "").toUpperCase()}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-center text-gray-700 dark:text-gray-300 font-medium">
                              {item.is_fatal ? "Yes" : "No"}
                            </td>
                            {hasMarksData && (
                              <td className="px-6 py-4 text-center text-gray-700 dark:text-gray-300 font-medium">
                                {typeof item.marks_obtained === "number" || typeof item.marks_possible === "number"
                                  ? `${typeof item.marks_obtained === "number" ? item.marks_obtained : ""} / ${typeof item.marks_possible === "number" ? item.marks_possible : ""
                                  }`
                                  : ""}
                              </td>
                            )}
                            {hasEvidenceData && (
                              <td className="px-6 py-4 text-gray-700 dark:text-gray-300 max-w-[280px]">
                                <span className="line-clamp-2">{item.evidence || item.explanation || ""}</span>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </motion.div>
            </>
          )}
        </main>
      </div>
    </div>
  );
};

export default SingleFileResult;
