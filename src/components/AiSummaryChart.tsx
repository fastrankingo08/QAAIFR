import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";
import { useMemo } from "react";
import type { TooltipProps } from "recharts";
import type { NameType, ValueType } from "recharts/types/component/DefaultTooltipContent";

interface AiSummaryChartProps {
  data?: ActivityTimelinePoint[];
  qualityScore?: number;
  /** Optional summary to show below chart (always visible) */
  showDefaultSummary?: boolean;
}

type ActivityTimelinePoint = {
  name: string;
  value: number;
  total_files?: number;
  approved?: number;
  approved_files?: number;
  duplicate?: number;
  duplicate_files?: number;
  rework?: number;
  rework_files?: number;
  reject?: number;
  rejected?: number;
  rejected_files?: number;
  failed?: number;
  failed_files?: number;
  start_date?: string;
  end_date?: string;
  range_label?: string;
};

type ChartPoint = {
  name: string;
  value: number;
  approved: number;
  duplicate: number;
  rework: number;
  reject: number;
  rangeLabel: string;
};

const BARS = [
  { key: "value", label: "Total", color: "#7B5CFF" },
  { key: "approved", label: "Completed", color: "#10B981" },
  { key: "rework", label: "Rework", color: "#F59E0B" },
];

const formatK = (value: number) => `${Math.round(value / 1000)}k`;
const formatYAxisTick = (value: number, maxVal: number) =>
  maxVal >= 1000 ? formatK(value) : String(Math.round(value));
const asNumber = (...values: Array<number | undefined>) =>
  values.find((v) => typeof v === "number" && Number.isFinite(v)) ?? 0;

const CustomTooltip = ({
  active,
  payload,
  label,
}: TooltipProps<ValueType, NameType>) => {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload as ChartPoint;

  return (
    <div className="rounded-xl bg-gray-900 dark:bg-gray-800 px-4 py-3 text-white shadow-xl border border-gray-700 text-sm min-w-[160px]">
      <div className="font-semibold mb-2 text-gray-200">{point?.rangeLabel || label}</div>
      {BARS.map((bar) => {
        const val = (point as unknown as Record<string, number>)[bar.key] ?? 0;
        return (
          <div key={bar.key} className="flex items-center justify-between gap-4 py-1">
            <span className="flex items-center gap-2" style={{ color: bar.color }}>
              <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: bar.color }} />
              {bar.label}
            </span>
            <span className="font-semibold text-white">{val.toLocaleString()}</span>
          </div>
        );
      })}
    </div>
  );
};

const AiSummaryChart: React.FC<AiSummaryChartProps> = ({ data, showDefaultSummary = true }) => {
  const chartData = useMemo<ChartPoint[]>(() => {
    const source = data && data.length > 0 ? data : [];
    return source.map((item) => {
      const total = asNumber(item.value, item.total_files);
      const approved = asNumber(item.approved, item.approved_files);
      const duplicate = asNumber(item.duplicate, item.duplicate_files);
      const rework = asNumber(item.rework, item.rework_files);
      const reject = asNumber(item.reject, item.rejected, item.rejected_files, item.failed, item.failed_files);
      const rangeLabel =
        item.range_label ||
        (item.start_date && item.end_date ? `${item.start_date} - ${item.end_date}` : item.name);
      return { name: item.name, value: total, approved, duplicate, rework, reject, rangeLabel };
    });
  }, [data]);

  const yAxisConfig = useMemo(() => {
    const maxVal = chartData.length
      ? Math.max(...chartData.map((d) => Math.max(d.value, d.approved, d.rework, d.duplicate)), 1)
      : 10;
    const domainMax = Math.max(Math.ceil(maxVal * 1.15), maxVal + 5, 10);
    const domain: [number, number] = [0, domainMax];
    let ticks: number[];
    if (domainMax <= 20) {
      ticks = [0, 5, 10, 15, 20].filter((t) => t <= domainMax);
      if (ticks.length < 2) ticks = [0, domainMax];
    } else if (domainMax <= 100) {
      const step = domainMax <= 50 ? 10 : 20;
      ticks = [];
      for (let t = 0; t <= domainMax; t += step) ticks.push(t);
      if (ticks[ticks.length - 1] !== domainMax) ticks.push(domainMax);
    } else if (domainMax < 1000) {
      const step = domainMax <= 200 ? 50 : 100;
      ticks = [];
      for (let t = 0; t <= domainMax; t += step) ticks.push(t);
      if (ticks[ticks.length - 1] !== domainMax) ticks.push(domainMax);
    } else {
      ticks = [
        0,
        Math.round(domainMax * 0.25),
        Math.round(domainMax * 0.5),
        Math.round(domainMax * 0.75),
        domainMax,
      ];
    }
    return { domain, ticks, maxVal: domainMax };
  }, [chartData]);

  const summaryValues = chartData.length
    ? chartData.reduce(
      (acc, point) => ({
        value: acc.value + (Number.isFinite(point.value) ? point.value : 0),
        approved: acc.approved + (Number.isFinite(point.approved) ? point.approved : 0),
        rework: acc.rework + (Number.isFinite(point.rework) ? point.rework : 0),
      }),
      { value: 0, approved: 0, rework: 0 }
    )
    : null;

  if (chartData.length === 0) {
    return (
      <div className="relative w-full">
        <div className="h-60 rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-600 flex flex-col items-center justify-center gap-2 bg-gray-50/50 dark:bg-gray-800/30">
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">No activity data available</p>
          <p className="text-xs text-gray-400 dark:text-gray-500">Upload files to see analytics</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full">
      <div className="h-60">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }} barCategoryGap="25%" barGap={4}>
            <CartesianGrid stroke="#E5E7EB" strokeDasharray="4 4" vertical={false} className="dark:stroke-gray-700" />
            <XAxis
              dataKey="name"
              stroke="#64748B"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11 }}
            />
            <YAxis
              stroke="#64748B"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11 }}
              tickFormatter={(v) => formatYAxisTick(Number(v), yAxisConfig.maxVal)}
              domain={yAxisConfig.domain}
              ticks={yAxisConfig.ticks}
              width={36}
            />
            <Tooltip
              content={<CustomTooltip />}
              cursor={{ fill: "rgba(44, 113, 246, 0.08)" }}
            />
            <Legend
              iconType="circle"
              iconSize={10}
              formatter={(value) => (
                <span className="text-xs font-medium text-gray-600 dark:text-gray-400">{value}</span>
              )}
            />
            {BARS.map((bar) => (
              <Bar
                key={bar.key}
                dataKey={bar.key}
                name={bar.label}
                fill={bar.color}
                radius={[4, 4, 0, 0]}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      {/* Default summary - always visible */}
      {showDefaultSummary && summaryValues && (
        <div className="mt-3 grid grid-cols-3 gap-2">
          {BARS.map((bar) => {
            const val = (summaryValues as Record<string, number>)[bar.key] ?? 0;
            return (
              <div
                key={bar.key}
                className="rounded-lg px-2 py-1.5 text-center border"
                style={{
                  borderColor: `${bar.color}40`,
                  backgroundColor: `${bar.color}12`,
                }}
                title={`${bar.label}: ${val.toLocaleString()}`}
              >
                <div className="text-[10px] font-medium text-gray-600 dark:text-gray-400 truncate">{bar.label}</div>
                <div className="text-sm font-bold" style={{ color: bar.color }}>
                  {val.toLocaleString()}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AiSummaryChart;
