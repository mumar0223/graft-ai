"use client";

import * as React from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
} from "recharts";
import { BarChart3, LineChart as LineIcon, PieChart as PieIcon, Copy, Check } from "lucide-react";
import { cn } from "@/lib/utils";

const GRAFT_PALETTE = [
  "#FF2A5F",
  "#10B981",
  "#38BDF8",
  "#F59E0B",
  "#A855F7",
  "#F43F5E",
  "#14B8A6",
  "#6366F1",
];

function sanitizeColor(val: unknown, fallback: string): string {
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (
      trimmed !== "" &&
      trimmed !== "true" &&
      trimmed !== "false" &&
      trimmed !== "undefined" &&
      trimmed !== "null"
    ) {
      return trimmed;
    }
  }
  return fallback;
}

export function ChartSkeleton() {
  return (
    <div className="my-3 h-[300px] w-full rounded-xl border border-[#28192D] bg-[#0E0812] overflow-hidden p-4 flex flex-col justify-between select-none animate-pulse">
      <div className="flex items-center justify-between pb-2.5 border-b border-[#28192D]">
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded-lg bg-[#1A0E1B]" />
          <div className="h-3.5 w-36 rounded bg-[#1A0E1B]" />
        </div>
        <div className="h-5 w-20 rounded-full bg-[#1A0E1B]" />
      </div>

      <div className="flex-1 w-full flex items-end justify-between gap-3 px-3 pt-4 pb-2">
        <div className="w-full h-[62%] rounded-t bg-[#FF2A5F]/20" />
        <div className="w-full h-[38%] rounded-t bg-[#FF2A5F]/15" />
        <div className="w-full h-[84%] rounded-t bg-[#FF2A5F]/25" />
        <div className="w-full h-[54%] rounded-t bg-[#FF2A5F]/18" />
        <div className="w-full h-[76%] rounded-t bg-[#FF2A5F]/22" />
        <div className="w-full h-[46%] rounded-t bg-[#FF2A5F]/15" />
      </div>

      <div className="flex justify-between px-2 pt-2 border-t border-[#28192D]">
        <div className="h-2.5 w-10 rounded bg-[#1A0E1B]" />
        <div className="h-2.5 w-10 rounded bg-[#1A0E1B]" />
        <div className="h-2.5 w-10 rounded bg-[#1A0E1B]" />
        <div className="h-2.5 w-10 rounded bg-[#1A0E1B]" />
      </div>
    </div>
  );
}

export function parseMermaidXyChart(code: string) {
  if (!code || !/xychart(?:-beta)?/i.test(code)) return null;

  const titleMatch = code.match(/title\s+["']?([^"'\n\r]+)["']?/i);
  const title = titleMatch ? titleMatch[1].trim() : "Metrics Comparison";

  const xAxisMatch = code.match(/x-axis\s*\[([^\]]+)\]/i);
  const categories = xAxisMatch
    ? xAxisMatch[1]
        .split(",")
        .map((s) => s.replace(/["']/g, "").trim())
        .filter(Boolean)
    : [];

  const yAxisMatch = code.match(/y-axis\s+["']?([^"'\n\r]+)["']?/i);
  const yLabel = yAxisMatch ? yAxisMatch[1].trim() : "";
  const unit = /%/i.test(yLabel) ? "%" : "";

  const barMatch = code.match(/bar\s*\[([^\]]+)\]/i);
  const lineMatch = code.match(/line\s*\[([^\]]+)\]/i);
  const valMatch = barMatch || lineMatch;
  const isLine = Boolean(lineMatch && !barMatch);

  const values = valMatch
    ? valMatch[1]
        .split(",")
        .map((v) => Number(v.replace(/[^0-9.-]/g, "").trim()))
        .filter((v) => !Number.isNaN(v))
    : [];

  if (categories.length > 0 && values.length > 0) {
    const data = categories.map((name, idx) => ({
      name,
      value: values[idx] ?? 0,
    }));

    return {
      chartType: isLine ? "line" : "bar",
      title,
      unit,
      data,
      xKey: "name",
      series: [{ key: "value", name: yLabel || "Value", color: "#FF2A5F" }],
    };
  }

  return null;
}

export function parseFlexibleChartJson(raw: string): Record<string, unknown> | null {
  if (!raw) return null;
  const trimmed = raw.trim();

  const fromMermaid = parseMermaidXyChart(trimmed);
  if (fromMermaid) return fromMermaid;

  try {
    return JSON.parse(trimmed);
  } catch {
    // try lenient cleanup below
  }

  let cleaned = trimmed
    .replace(/^```(?:chart|json|chart-json|json-chart|recharts|mermaid|xychart(?:-beta)?)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  const fromMermaidCleaned = parseMermaidXyChart(cleaned);
  if (fromMermaidCleaned) return fromMermaidCleaned;

  cleaned = cleaned
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "")
    .replace(/,\s*([}\]])/g, "$1");

  try {
    return JSON.parse(cleaned);
  } catch {
    // ignore
  }

  try {
    const quoteKeys = cleaned.replace(/([{,]\s*)([a-zA-Z0-9_$]+)\s*:/g, '$1"$2":');
    return JSON.parse(quoteKeys);
  } catch {
    return null;
  }
}

export interface NormalizedChartSpec {
  chartType: string;
  title: string;
  data: Array<Record<string, unknown>>;
  xKey?: string;
  series?: Array<{ key: string; name: string; color?: string }>;
  summary?: string;
  unit?: string;
}

export function normalizeChartSpec(spec: unknown): NormalizedChartSpec {
  if (!spec || typeof spec !== "object") {
    return { chartType: "bar", title: "Data Visualization", data: [] };
  }

  const obj = spec as Record<string, unknown>;
  const chartType = String(obj.type || obj.chartType || "bar").toLowerCase();
  const title = String(obj.title || "Data Visualization");
  const summary = typeof obj.summary === "string" ? obj.summary : "";
  const unit = typeof obj.unit === "string" ? obj.unit : "";

  if (Array.isArray(spec)) {
    return {
      chartType,
      title,
      data: spec as Array<Record<string, unknown>>,
      summary,
      unit,
    };
  }

  const rawArray =
    obj.data || obj.dataset || obj.items || obj.records || obj.points || obj.rows || obj.values;

  if (Array.isArray(rawArray) && rawArray.length > 0 && typeof rawArray[0] === "object") {
    const sanitizedSeries = Array.isArray(obj.series)
      ? obj.series.map((rawS, idx) => {
          const s = rawS as Record<string, unknown>;
          return {
            key: String(s.key || s.dataKey || s.name || "value"),
            name: String(s.name || s.label || s.key || "Value"),
            color: sanitizeColor(
              s.color || s.stroke || s.fill,
              GRAFT_PALETTE[idx % GRAFT_PALETTE.length]
            ),
          };
        })
      : undefined;

    return {
      chartType,
      title,
      data: rawArray as Array<Record<string, unknown>>,
      xKey: typeof (obj.xKey || obj.xAxisKey || obj.x) === "string"
        ? String(obj.xKey || obj.xAxisKey || obj.x)
        : undefined,
      series: sanitizedSeries,
      summary,
      unit,
    };
  }

  const categories = obj.categories || obj.xAxis || obj.labels || obj.x;
  const rawSeries = obj.series || obj.datasets;
  if (Array.isArray(categories) && Array.isArray(rawSeries) && categories.length > 0) {
    const data = categories.map((cat, idx) => {
      const row: Record<string, unknown> = { name: String(cat) };
      for (const rawS of rawSeries) {
        const s = rawS as Record<string, unknown>;
        const sName = String(s.name || s.label || "Value");
        const val = Array.isArray(s.data) ? s.data[idx] : s[String(cat)];
        row[sName] = val;
      }
      return row;
    });
    return {
      chartType,
      title,
      data,
      xKey: "name",
      series: rawSeries.map((rawS, idx) => {
        const s = rawS as Record<string, unknown>;
        return {
          key: String(s.name || s.label || "Value"),
          name: String(s.name || s.label || "Value"),
          color: sanitizeColor(
            s.color || s.stroke || s.fill || s.borderColor || s.backgroundColor,
            GRAFT_PALETTE[idx % GRAFT_PALETTE.length]
          ),
        };
      }),
      summary,
      unit,
    };
  }

  return { chartType, title, data: [], summary, unit };
}

function ChartView({
  normalized,
  rawJson,
}: {
  normalized: NormalizedChartSpec;
  rawJson?: string;
}) {
  const [activeType, setActiveType] = React.useState<string>(normalized.chartType || "bar");
  const [copied, setCopied] = React.useState(false);

  const data = React.useMemo(() => {
    return normalized.data.map((item) => {
      if (!item || typeof item !== "object") return item;
      const cleaned: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(item)) {
        if (typeof v === "string") {
          const stripped = v.replace(/[,%]/g, "").trim();
          const num = Number(stripped);
          if (!Number.isNaN(num) && stripped !== "") {
            cleaned[k] = num;
            continue;
          }
        }
        cleaned[k] = v;
      }
      return cleaned;
    });
  }, [normalized.data]);

  const sample = React.useMemo(() => data[0] || {}, [data]);
  const allKeys = React.useMemo(() => Object.keys(sample), [sample]);
  const xKey =
    normalized.xKey || allKeys.find((k) => typeof sample[k] === "string") || allKeys[0] || "name";
  const defaultYKey =
    allKeys.find((k) => typeof sample[k] === "number" && k !== xKey) || allKeys[1] || "value";
  const yKey = normalized.series?.[0]?.key || defaultYKey;

  const seriesList = React.useMemo(() => {
    if (Array.isArray(normalized.series) && normalized.series.length > 0) {
      return normalized.series;
    }
    const numKeys = allKeys.filter((k) => k !== xKey && typeof sample[k] === "number");
    if (numKeys.length > 0) {
      return numKeys.map((key, idx) => ({
        key,
        name: key.charAt(0).toUpperCase() + key.slice(1),
        color: GRAFT_PALETTE[idx % GRAFT_PALETTE.length],
      }));
    }
    return [{ key: defaultYKey, name: "Value", color: GRAFT_PALETTE[0] }];
  }, [normalized.series, allKeys, xKey, sample, defaultYKey]);

  const handleCopy = () => {
    const payload = rawJson || JSON.stringify(normalized, null, 2);
    navigator.clipboard.writeText(payload).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (data.length === 0) return null;

  const unit = normalized.unit || "";

  return (
    <div className="my-3 w-full rounded-xl border border-[#28192D] bg-[#0E0812] overflow-hidden shadow-sm select-none">
      <div className="px-3.5 py-2 bg-[#140D18] border-b border-[#28192D] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="h-6 w-6 rounded-md bg-[#FF2A5F]/15 border border-[#FF2A5F]/30 text-[#FF2A5F] flex items-center justify-center shrink-0">
            {activeType === "line" || activeType === "area" ? (
              <LineIcon className="h-3.5 w-3.5" />
            ) : activeType === "pie" ? (
              <PieIcon className="h-3.5 w-3.5" />
            ) : (
              <BarChart3 className="h-3.5 w-3.5" />
            )}
          </div>
          <span className="text-xs font-semibold text-white truncate font-mono">
            {normalized.title}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden sm:flex items-center rounded-md border border-[#28192D] bg-[#0B0710] p-0.5 text-[10px] font-mono">
            {(["bar", "line", "area"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setActiveType(t)}
                className={cn(
                  "px-1.5 py-0.5 rounded capitalize cursor-pointer transition-colors",
                  activeType === t
                    ? "bg-[#FF2A5F] text-white font-semibold"
                    : "text-zinc-400 hover:text-white"
                )}
              >
                {t}
              </button>
            ))}
            {seriesList.length === 1 && (
              <button
                type="button"
                onClick={() => setActiveType("pie")}
                className={cn(
                  "px-1.5 py-0.5 rounded capitalize cursor-pointer transition-colors",
                  activeType === "pie"
                    ? "bg-[#FF2A5F] text-white font-semibold"
                    : "text-zinc-400 hover:text-white"
                )}
              >
                pie
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 text-[10.5px] font-mono text-zinc-400 hover:text-white cursor-pointer px-1.5 py-1 rounded hover:bg-white/5"
            title="Copy chart data"
          >
            {copied ? (
              <Check className="h-3 w-3 text-emerald-400" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
          </button>
        </div>
      </div>

      <div className="p-3 pt-4 w-full h-[250px] overflow-x-auto">
        <div className={cn("w-full h-full", data.length > 6 && "min-w-[460px]")}>
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 460, height: 225 }}>
            {activeType === "pie" ? (
              <PieChart>
                <RechartsTooltip
                  contentStyle={{
                    backgroundColor: "#140D18",
                    borderColor: "#28192D",
                    borderRadius: "10px",
                    fontSize: "11.5px",
                    color: "#F8FAFC",
                  }}
                  formatter={(val: unknown) => [`${val}${unit}`, "Value"]}
                />
                <Pie
                  isAnimationActive={false}
                  data={data.map((d, idx) => ({
                    ...d,
                    fill: sanitizeColor(d.fill || d.color, GRAFT_PALETTE[idx % GRAFT_PALETTE.length]),
                  }))}
                  dataKey={yKey}
                  nameKey={xKey}
                  cx="50%"
                  cy="50%"
                  outerRadius={78}
                  innerRadius={42}
                  paddingAngle={3}
                />
                <Legend
                  height={28}
                  formatter={(val) => (
                    <span className="text-[11px] font-mono text-zinc-300">{val}</span>
                  )}
                />
              </PieChart>
            ) : activeType === "line" ? (
              <LineChart data={data} margin={{ top: 8, right: 14, left: -12, bottom: data.length > 4 ? 26 : 6 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#28192D" opacity={0.7} />
                <XAxis
                  dataKey={xKey}
                  stroke="#94A3B8"
                  fontSize={10.5}
                  tickLine={false}
                  interval={0}
                  angle={data.length > 4 ? -18 : 0}
                  textAnchor={data.length > 4 ? "end" : "middle"}
                  height={data.length > 4 ? 48 : 26}
                />
                <YAxis
                  stroke="#94A3B8"
                  fontSize={10.5}
                  tickLine={false}
                  tickFormatter={(v) => `${v}${unit}`}
                />
                <RechartsTooltip
                  contentStyle={{
                    backgroundColor: "#140D18",
                    borderColor: "#28192D",
                    borderRadius: "10px",
                    fontSize: "11.5px",
                    color: "#F8FAFC",
                  }}
                />
                {seriesList.map((s, idx) => (
                  <Line
                    key={s.key || idx}
                    isAnimationActive={false}
                    type="monotone"
                    dataKey={s.key}
                    name={s.name}
                    stroke={sanitizeColor(s.color, GRAFT_PALETTE[idx % GRAFT_PALETTE.length])}
                    strokeWidth={2.5}
                    dot={{ r: 3.5 }}
                    activeDot={{ r: 5 }}
                  />
                ))}
              </LineChart>
            ) : activeType === "area" ? (
              <AreaChart data={data} margin={{ top: 8, right: 14, left: -12, bottom: data.length > 4 ? 26 : 6 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#28192D" opacity={0.7} />
                <XAxis
                  dataKey={xKey}
                  stroke="#94A3B8"
                  fontSize={10.5}
                  tickLine={false}
                  interval={0}
                  angle={data.length > 4 ? -18 : 0}
                  textAnchor={data.length > 4 ? "end" : "middle"}
                  height={data.length > 4 ? 48 : 26}
                />
                <YAxis
                  stroke="#94A3B8"
                  fontSize={10.5}
                  tickLine={false}
                  tickFormatter={(v) => `${v}${unit}`}
                />
                <RechartsTooltip
                  contentStyle={{
                    backgroundColor: "#140D18",
                    borderColor: "#28192D",
                    borderRadius: "10px",
                    fontSize: "11.5px",
                    color: "#F8FAFC",
                  }}
                />
                {seriesList.map((s, idx) => {
                  const color = sanitizeColor(s.color, GRAFT_PALETTE[idx % GRAFT_PALETTE.length]);
                  return (
                    <Area
                      key={s.key || idx}
                      isAnimationActive={false}
                      type="monotone"
                      dataKey={s.key}
                      name={s.name}
                      stroke={color}
                      strokeWidth={2}
                      fill={color}
                      fillOpacity={0.22}
                    />
                  );
                })}
              </AreaChart>
            ) : (
              <BarChart data={data} margin={{ top: 8, right: 14, left: -12, bottom: data.length > 4 ? 26 : 6 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#28192D" opacity={0.7} />
                <XAxis
                  dataKey={xKey}
                  stroke="#94A3B8"
                  fontSize={10.5}
                  tickLine={false}
                  interval={0}
                  angle={data.length > 4 ? -18 : 0}
                  textAnchor={data.length > 4 ? "end" : "middle"}
                  height={data.length > 4 ? 48 : 26}
                />
                <YAxis
                  stroke="#94A3B8"
                  fontSize={10.5}
                  tickLine={false}
                  tickFormatter={(v) => `${v}${unit}`}
                />
                <RechartsTooltip
                  contentStyle={{
                    backgroundColor: "#140D18",
                    borderColor: "#28192D",
                    borderRadius: "10px",
                    fontSize: "11.5px",
                    color: "#F8FAFC",
                  }}
                />
                {seriesList.map((s, idx) => (
                  <Bar
                    key={s.key || idx}
                    isAnimationActive={false}
                    dataKey={s.key}
                    name={s.name}
                    fill={sanitizeColor(s.color, GRAFT_PALETTE[idx % GRAFT_PALETTE.length])}
                    radius={[4, 4, 0, 0]}
                  >
                    {seriesList.length === 1 &&
                      data.map((_, cellIdx) => (
                        <Cell
                          key={`cell-${cellIdx}`}
                          fill={GRAFT_PALETTE[cellIdx % GRAFT_PALETTE.length]}
                        />
                      ))}
                  </Bar>
                ))}
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>

      {normalized.summary && (
        <div className="px-3.5 py-1.5 border-t border-[#28192D] bg-[#140D18]/70 text-[11px] text-zinc-400">
          {normalized.summary}
        </div>
      )}
    </div>
  );
}

export const InlineMarkdownChart = React.memo(function InlineMarkdownChart({
  rawJson,
  isStreaming,
}: {
  rawJson: string;
  isStreaming?: boolean;
}) {
  const normalized = React.useMemo(() => {
    const parsed = parseFlexibleChartJson(rawJson);
    if (!parsed) return null;
    return normalizeChartSpec(parsed);
  }, [rawJson]);

  if (!normalized || normalized.data.length === 0) {
    if (isStreaming) {
      return <ChartSkeleton />;
    }
    return null;
  }

  return <ChartView normalized={normalized} rawJson={rawJson} />;
});

