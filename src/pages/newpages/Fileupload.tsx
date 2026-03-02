import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Upload, FileAudio, X, CheckCircle, AlertCircle } from "lucide-react";
import Navbar from "../../components/Navbar";
import Sidebar from "../../components/Sidebar";
import { uploadFiles as apiUploadFiles } from "../../api";
import { useGetProcessesFromDashboardQuery } from "../../store/apiSlice";

const MAX_FILES = 20;
const MAX_FILE_SIZE = 20 * 1024 * 1024;
const ALLOWED_TYPE = "audio/mpeg";

type UploadStatus = "pending" | "uploading" | "success" | "error";

interface FileItem {
  id: string;
  file: File;
  status: UploadStatus;
  error?: string;
}

interface ProcessItem {
  id: number;
  name: string;
  is_active?: boolean;
}

const formatFileSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const Fileupload = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const selectedProcessName = (location.state?.selectedProcess as string | undefined)?.trim() || "";
  const selectedProcessId = (location.state?.selectedProcessId as number | undefined) || null;

  const [isCollapsed, setIsCollapsed] = useState(false);
  const [files, setFiles] = useState<FileItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [processId, setProcessId] = useState<number | "">("");
  const [processError, setProcessError] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [summary, setSummary] = useState<{ success: number; failed: number; errors: string[] } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: processList = [] } = useGetProcessesFromDashboardQuery();
  const processes = processList as ProcessItem[];

  useEffect(() => {
    if (processList.length === 0) {
      setProcessError("Failed to load processes.");
      return;
    }
    setProcessError("");

    if (selectedProcessId) {
      const byId = processList.find((p) => p.id === selectedProcessId);
      if (byId) {
        setProcessId(byId.id);
        return;
      }
    }

    if (selectedProcessName) {
      const byName = processList.find((p) => p.name.toLowerCase() === selectedProcessName.toLowerCase());
      if (byName) {
        setProcessId(byName.id);
        return;
      }
    }

    const firstActive = processList.find((p) => p.is_active !== false) || processList[0];
    if (firstActive) setProcessId(firstActive.id);
  }, [processList, selectedProcessId, selectedProcessName]);

  const handleFiles = (newFiles: FileList | null) => {
    if (!newFiles) return;
    setUploadError("");
    const validFiles: FileItem[] = [];
    const errors: string[] = [];

    Array.from(newFiles).forEach((file) => {
      if (files.some((f) => f.file.name === file.name && f.file.size === file.size)) return;
      if (file.type !== ALLOWED_TYPE && !file.name.toLowerCase().endsWith(".mp3")) {
        errors.push(`${file.name}: Only .mp3 files are allowed`);
        return;
      }
      if (file.size > MAX_FILE_SIZE) {
        errors.push(`${file.name}: File size exceeds 20MB`);
        return;
      }
      if (files.length + validFiles.length >= MAX_FILES) {
        errors.push(`Maximum ${MAX_FILES} files allowed`);
        return;
      }
      validFiles.push({ id: crypto.randomUUID(), file, status: "pending" });
    });

    if (errors.length) setUploadError(errors.join(" | "));
    setFiles((prev) => [...prev, ...validFiles]);
  };

  const removeFile = (id: string) => setFiles((prev) => prev.filter((item) => item.id !== id));

  const clearAll = () => {
    setFiles([]);
    setUploadError("");
    setSummary(null);
    setUploadProgress(0);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleUpload = async () => {
    if (!files.length || !processId) return;
    setIsUploading(true);
    setUploadProgress(0);
    setSummary(null);
    setUploadError("");
    setFiles((prev) => prev.map((f) => ({ ...f, status: "uploading", error: undefined })));

    try {
      const result = await apiUploadFiles(
        files.map((item) => item.file),
        processId,
        (progress) => setUploadProgress(Math.min(99, progress))
      );

      const successCount = result.success ? files.length : 0;
      const failedCount = result.success ? 0 : files.length;
      const errors = result.success ? [] : [result.error || "Upload failed"];

      setFiles((prev) =>
        prev.map((f) => ({
          ...f,
          status: result.success ? "success" : "error",
          error: result.success ? undefined : result.error,
        }))
      );

      setUploadProgress(100);
      setSummary({ success: successCount, failed: failedCount, errors });

      const batchUuid = result.batch_uuid;
      if (batchUuid) {
        sessionStorage.setItem("current_batch_uuid", batchUuid);
        sessionStorage.setItem("current_batch_uuids", JSON.stringify([batchUuid]));
        sessionStorage.setItem("expected_batch_file_count", String(successCount));
        navigate(`/batches/${encodeURIComponent(batchUuid)}`, {
          state: { batchUuid, batchUuids: [batchUuid], expectedFileCount: successCount },
        });
      } else if (result.success) {
        navigate("/batches");
      }
    } catch (err) {
      console.error("Upload API error:", err);
      const message = "Network error while uploading files.";
      setUploadError(message);
      setFiles((prev) => prev.map((f) => ({ ...f, status: "error", error: message })));
      setSummary({ success: 0, failed: files.length, errors: [message] });
      setUploadProgress(0);
    } finally {
      setIsUploading(false);
    }
  };

  const canUpload = useMemo(() => files.length > 0 && !isUploading && !!processId, [files.length, isUploading, processId]);

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 dark:from-gray-950 dark:via-gray-900 dark:to-slate-900 overflow-x-hidden">
      <Sidebar isCollapsed={isCollapsed} toggleSidebar={() => setIsCollapsed((p) => !p)} />
      <div className={`flex-1 transition-all duration-300 ${isCollapsed ? "pl-0 md:pl-[72px]" : "pl-0 md:pl-[240px]"}`}>
        <Navbar toggleSidebar={() => setIsCollapsed((p) => !p)} />

        <main className="mx-auto w-full max-w-[720px] px-4 py-8 sm:px-6 lg:px-8">
          {/* Hero Header */}
          <div className="mb-8 rounded-2xl bg-gradient-to-br from-[#2C71F6] via-[#1d4ed8] to-[#1e3a8a] dark:from-[#2563eb] dark:via-[#1d4ed8] dark:to-[#1e3a8a] p-8 shadow-xl shadow-blue-500/15 dark:shadow-blue-900/20">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm">
                <Upload className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Upload Files</h1>
                <p className="mt-1 text-indigo-100 text-sm">Upload MP3 audio files for QA processing</p>
              </div>
            </div>
          </div>

          {/* Main Upload Card */}
          <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-lg overflow-hidden">
            {/* Process Selector */}
            <div className="border-b border-gray-200 dark:border-gray-700 px-6 py-5 bg-gray-50/80 dark:bg-gray-800/50">
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">Select Process</label>
              <select
                value={processId}
                onChange={(e) => setProcessId(e.target.value ? Number(e.target.value) : "")}
                disabled={isUploading}
                className="h-11 w-full max-w-xs rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-900 px-4 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent disabled:opacity-60"
              >
                <option value="">Choose a process...</option>
                {processes
                  .filter((p) => p.is_active !== false)
                  .map((process) => (
                    <option key={process.id} value={process.id}>
                      {process.name}
                    </option>
                  ))}
              </select>
              {processError && (
                <p className="mt-2 text-sm text-red-600 dark:text-red-400 flex items-center gap-1">
                  <AlertCircle className="w-4 h-4" />
                  {processError}
                </p>
              )}
            </div>

            {/* Drop Zone */}
            <div className="p-6">
              <div
                className={`relative rounded-2xl border-2 border-dashed p-10 text-center transition-all cursor-pointer ${
                  isDragging
                    ? "border-indigo-500 bg-indigo-50/80 dark:bg-indigo-950/30"
                    : "border-gray-300 dark:border-gray-600 bg-gray-50/50 dark:bg-gray-800/30 hover:border-indigo-400 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/20"
                }`}
                onClick={() => !isUploading && fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!isUploading) setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  if (!isUploading) handleFiles(e.dataTransfer.files);
                }}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".mp3,audio/mpeg"
                  multiple
                  className="hidden"
                  onChange={(e) => handleFiles(e.target.files)}
                />
                <div className="flex flex-col items-center gap-3">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-100 dark:bg-indigo-900/50">
                    <FileAudio className="w-8 h-8 text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <div>
                    <p className="text-base font-semibold text-gray-900 dark:text-white">
                      <span className="text-indigo-600 dark:text-indigo-400">Choose files</span> or drag and drop
                    </p>
                    <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                      MP3 files only · Max 20 files · 20MB per file
                    </p>
                  </div>
                </div>
              </div>

              {/* File List */}
              {files.length > 0 && (
                <div className="mt-6">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                      {files.length} file{files.length !== 1 ? "s" : ""} selected
                    </h3>
                    <button
                      type="button"
                      onClick={clearAll}
                      disabled={isUploading}
                      className="text-sm font-medium text-gray-500 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-50"
                    >
                      Clear all
                    </button>
                  </div>
                  <div className="max-h-[200px] overflow-y-auto rounded-xl border border-gray-200 dark:border-gray-700 divide-y divide-gray-100 dark:divide-gray-800">
                    {files.map((fileObj) => (
                      <div
                        key={fileObj.id}
                        className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-800/50"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <FileAudio className="w-5 h-5 text-gray-400 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                              {fileObj.file.name}
                            </p>
                            <p className="text-xs text-gray-500 dark:text-gray-400">
                              {formatFileSize(fileObj.file.size)}
                            </p>
                          </div>
                          {fileObj.status === "success" && (
                            <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                          )}
                          {fileObj.status === "error" && (
                            <AlertCircle className="w-5 h-5 text-red-500 shrink-0" />
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFile(fileObj.id)}
                          disabled={isUploading}
                          className="p-2 rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400 disabled:opacity-50 shrink-0"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Progress Bar */}
              {isUploading && (
                <div className="mt-6">
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-gray-600 dark:text-gray-400">Uploading...</span>
                    <span className="font-medium text-indigo-600 dark:text-indigo-400">{uploadProgress}%</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
                    <div
                      className="h-full bg-gradient-to-r from-[#2C71F6] to-[#1d4ed8] transition-all duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Error Message */}
              {(uploadError || (summary && summary.errors.length > 0)) && (
                <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-sm text-red-700 dark:text-red-300">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <span>{processError || uploadError || summary?.errors[0]}</span>
                </div>
              )}

              {/* Actions */}
              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={clearAll}
                  disabled={isUploading || files.length === 0}
                  className="flex-1 sm:flex-none h-11 rounded-xl border border-gray-200 dark:border-gray-600 px-6 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleUpload}
                  disabled={!canUpload}
                  className="flex-1 sm:flex-none h-11 rounded-xl bg-indigo-600 px-8 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-lg shadow-indigo-500/25"
                >
                  {isUploading ? "Uploading..." : "Start Upload"}
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default Fileupload;
