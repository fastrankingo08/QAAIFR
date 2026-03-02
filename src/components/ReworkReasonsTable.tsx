type ProcessRow = {
  process_id: number;
  process_name: string;
  total_files: number;
  completed_files: number;
  pending_files: number;
  failed_files: number;
  avg_time_minutes?: number;
  last_batch_at?: string;
};

interface ReworkReasonsTableProps {
  rows: ProcessRow[];
}

const formatRelativeDate = (dateStr?: string) => {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "—";
  const diffMs = Date.now() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return d.toLocaleDateString();
};

const ReworkReasonsTable = ({ rows }: ReworkReasonsTableProps) => {
  return (
    <div className="bg-white dark:bg-[#111827] rounded-xl border border-gray-200 dark:border-gray-700 shadow-[0_1px_2px_rgba(16,24,40,0.06)] p-4">
      <div className="text-sm font-semibold text-gray-900 dark:text-white mb-3">
        Process Distribution
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-[900px] w-full text-sm border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
          <thead className="text-xs text-gray-600 dark:text-white border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-[#1f2937]">
            <tr>
              <th className="text-left py-3 px-3 font-medium">Process Name</th>
              <th className="text-left py-3 px-3 font-medium">Files Uploaded</th>
              <th className="text-left py-3 px-3 font-medium">Processed</th>
              <th className="text-left py-3 px-3 font-medium">Queue</th>
              <th className="text-left py-3 px-3 font-medium">Failed</th>
              <th className="text-left py-3 px-3 font-medium">Success Rate</th>
              <th className="text-left py-3 px-3 font-medium">Avg Time</th>
              <th className="text-left py-3 px-3 font-medium">Last Batch</th>
            </tr>
          </thead>
          <tbody>
            {rows.length > 0 ? (
              rows.map((row) => {
                const successRate = row.total_files
                  ? (row.completed_files / row.total_files) * 100
                  : 0;

                return (
                  <tr
                    key={row.process_id}
                    className="border-b border-gray-100 dark:border-gray-700 last:border-0 text-gray-700 dark:text-white"
                  >
                    <td className="py-3 px-3 text-gray-900 dark:text-white">{row.process_name}</td>
                    <td className="py-3 px-3">{row.total_files}</td>
                    <td className="py-3 px-3">{row.completed_files}</td>
                    <td className="py-3 px-3">{row.pending_files}</td>
                    <td className="py-3 px-3">{row.failed_files}</td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <div className="w-20 h-1.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#17B530]"
                            style={{ width: `${Math.max(0, Math.min(successRate, 100))}%` }}
                          />
                        </div>
                        <span className="text-[#17B530] dark:text-white text-xs font-medium">
                          {Math.round(successRate)}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      {typeof row.avg_time_minutes === "number" ? `${row.avg_time_minutes.toFixed(1)} min` : "—"}
                    </td>
                    <td className="py-3 px-3 text-gray-500 dark:text-gray-400">
                      {formatRelativeDate(row.last_batch_at)}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td className="py-6 text-center text-gray-500 dark:text-white" colSpan={8}>
                  No process data available.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ReworkReasonsTable;
