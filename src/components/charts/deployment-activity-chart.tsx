"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  DeploymentSummary,
  GitHubDailyCommitPoint,
} from "@/lib/types";

export interface HeroMetricColumn {
  label: string;
  value: number;
  displayValue?: string | number;
  detail?: string;
  href?: string;
  highlight?: boolean;
}

interface DeploymentActivityChartProps {
  deployments: DeploymentSummary[];
  githubDailyCommits?: GitHubDailyCommitPoint[];
  days: 7 | 30;
  onChangeDays: (days: 7 | 30) => void;
  summaryColumns?: HeroMetricColumn[];
  title?: string;
}

interface TrendPoint {
  dateKey: string;
  label: string;
  deploys: number;
  commits: number;
  ready: number;
  failed: number;
  totalActivity: number;
}

function buildTrendSeries(
  deployments: DeploymentSummary[],
  githubDailyCommits: GitHubDailyCommitPoint[],
  days: 7 | 30
): TrendPoint[] {
  const buckets = new Map<string, TrendPoint>();
  const now = new Date();

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const dateKey = d.toISOString().slice(0, 10);
    const label =
      days === 7
        ? new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(d)
        : new Intl.DateTimeFormat(undefined, {
            month: "short",
            day: "numeric",
          }).format(d);
    buckets.set(dateKey, {
      dateKey,
      label,
      deploys: 0,
      commits: 0,
      ready: 0,
      failed: 0,
      totalActivity: 0,
    });
  }

  for (const dep of deployments) {
    if (!dep.createdAt) continue;
    const key = new Date(dep.createdAt).toISOString().slice(0, 10);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    bucket.deploys += 1;
    bucket.totalActivity += 1;
    if (dep.category === "success") bucket.ready += 1;
    else if (dep.category === "failed") bucket.failed += 1;
  }

  for (const gc of githubDailyCommits) {
    const bucket = buckets.get(gc.dateKey);
    if (!bucket) continue;
    bucket.commits += gc.commits;
    bucket.totalActivity += gc.commits;
  }

  return Array.from(buckets.values());
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: TrendPoint }>;
}

function ZentraTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;
  return (
    <div className="panel-elevated rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs">
      <div className="flex items-center gap-3">
        <span className="font-semibold text-[var(--foreground)]">
          {point.dateKey}
        </span>
        <span className="text-[var(--border)]">|</span>
        <span className="font-medium text-[var(--primary-soft-text)] tabular-nums">
          Deploys: {point.deploys}
        </span>
        <span className="text-[var(--border)]">|</span>
        <span className="font-medium text-[var(--chart-github-text)] tabular-nums">
          Commits: {point.commits}
        </span>
      </div>
    </div>
  );
}

function SteppedPipelineChart({
  columns,
  activeIndex,
  onSelectIndex,
}: {
  columns: HeroMetricColumn[];
  activeIndex: number;
  onSelectIndex: (idx: number) => void;
}) {
  const maxVal = Math.max(1, ...columns.map((c) => c.value));
  const colWidth = 140;
  const barWidth = 104;
  const chartHeight = 195;
  const bottomY = 185;
  const maxBarH = 145;

  const rects = columns.map((col, idx) => {
    const x = idx * colWidth;
    const h =
      col.value <= 0
        ? 14
        : Math.max(28, Math.round((col.value / maxVal) * maxBarH));
    const y = bottomY - h;
    return { col, idx, x, barX: x + 4, w: barWidth, y, h };
  });

  const activeRect = rects[activeIndex] ?? rects[0];
  const yTicks = [
    maxVal,
    Math.round(maxVal * 0.75),
    Math.round(maxVal * 0.5),
    Math.round(maxVal * 0.25),
    0,
  ];

  return (
    <div className="mt-4 space-y-3">
      <div className="relative flex items-stretch gap-2">
        {/* Y-Axis Scale */}
        <div
          aria-hidden="true"
          className="hidden w-8 shrink-0 flex-col justify-between py-2 text-right text-[11px] text-[var(--muted)] tabular-nums sm:flex"
        >
          {yTicks.map((t, i) => (
            <span key={i}>{t}</span>
          ))}
        </div>

        {/* Stepped Diagonal-Hatched SVG Pipeline */}
        <div className="relative min-w-0 flex-1 overflow-hidden rounded-[16px]">
          <svg
            viewBox={`0 0 ${columns.length * colWidth} ${chartHeight}`}
            className="h-48 w-full sm:h-52"
            role="img"
            aria-label="Stepped pipeline bar chart comparing projects, deployments, repositories, and commits"
          >
            <defs>
              <pattern
                id="funnelBlueHatch"
                width="8"
                height="8"
                patternTransform="rotate(42 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <rect width="8" height="8" fill="#3B82F6" fillOpacity="0.82" />
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="8"
                  stroke="#FFFFFF"
                  strokeOpacity="0.5"
                  strokeWidth="2.4"
                />
              </pattern>

              <pattern
                id="funnelSlopeHatch"
                width="8"
                height="8"
                patternTransform="rotate(42 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <rect width="8" height="8" fill="#60A5FA" fillOpacity="0.34" />
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="8"
                  stroke="#FFFFFF"
                  strokeOpacity="0.35"
                  strokeWidth="2"
                />
              </pattern>

              <linearGradient
                id="funnelActiveBar"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor="#3B82F6" />
                <stop offset="100%" stopColor="#1D4ED8" />
              </linearGradient>

              <linearGradient
                id="funnelColumnGlow"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.02" />
                <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.16" />
              </linearGradient>
            </defs>

            {/* Vertical Column Dividers & Active Spotlight */}
            {rects.map((r) => (
              <g key={`bg-${r.idx}`}>
                {r.idx === activeIndex ? (
                  <rect
                    x={r.x}
                    y={0}
                    width={colWidth - 2}
                    height={bottomY}
                    fill="url(#funnelColumnGlow)"
                  />
                ) : null}
                {r.idx > 0 ? (
                  <line
                    x1={r.x}
                    y1={4}
                    x2={r.x}
                    y2={bottomY}
                    stroke="var(--border)"
                    strokeWidth="1"
                  />
                ) : null}
              </g>
            ))}

            {/* Diagonal Sloped Connectors Between Stages */}
            {rects.slice(0, -1).map((curr, idx) => {
              const next = rects[idx + 1];
              const x1 = curr.barX + curr.w;
              const x2 = next.barX;
              const points = `${x1},${curr.y} ${x2},${next.y} ${x2},${bottomY} ${x1},${bottomY}`;
              return (
                <polygon
                  key={`slope-${idx}`}
                  points={points}
                  fill="url(#funnelSlopeHatch)"
                />
              );
            })}

            {/* Stage Bars + Top Floating Cap Pills */}
            {rects.map((r) => {
              const isActive = r.idx === activeIndex;
              return (
                <g
                  key={`bar-${r.idx}`}
                  onMouseEnter={() => onSelectIndex(r.idx)}
                  onClick={() => onSelectIndex(r.idx)}
                  className="cursor-pointer"
                >
                  <rect
                    x={r.barX}
                    y={r.y}
                    width={r.w}
                    height={r.h}
                    rx={2}
                    fill={
                      isActive
                        ? "url(#funnelActiveBar)"
                        : "url(#funnelBlueHatch)"
                    }
                    className="transition-all duration-300"
                  />
                  {/* Floating cap pill above bar */}
                  <rect
                    x={r.barX + r.w / 2 - 11}
                    y={Math.max(4, r.y - 10)}
                    width={22}
                    height={4.5}
                    rx={2.25}
                    fill={isActive ? "#1D4ED8" : "#93C5FD"}
                  />
                  {/* Invisible full-column hit target */}
                  <rect
                    x={r.x}
                    y={0}
                    width={colWidth}
                    height={bottomY}
                    fill="transparent"
                  />
                </g>
              );
            })}
          </svg>

          {/* Floating Tooltip Pill positioned over active stage */}
          {activeRect ? (
            <div
              className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 sm:left-auto sm:right-3 sm:translate-x-0"
            >
              <div className="panel-elevated rounded-full border border-[var(--border)] bg-[var(--surface)]/95 px-3.5 py-1.5 text-xs backdrop-blur-xs">
                <span className="font-semibold text-[var(--foreground)] tabular-nums">
                  {activeRect.col.displayValue ?? activeRect.col.value}
                </span>{" "}
                <span className="text-[var(--muted)]">
                  {activeRect.col.label}
                </span>
                {activeRect.col.detail ? (
                  <>
                    <span className="mx-1.5 text-[var(--border)]">|</span>
                    <span className="font-medium text-[var(--primary-soft-text)]">
                      {activeRect.col.detail}
                    </span>
                  </>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Stage Quick-Inspect Strip (functional replacement for Zentra bottom bar) */}
      {activeRect ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-xs">
          <div className="min-w-0">
            <span className="font-semibold text-[var(--foreground)]">
              {activeRect.col.label}:
            </span>{" "}
            <span className="text-[var(--muted)]">
              {activeRect.col.detail ||
                `${activeRect.col.displayValue ?? activeRect.col.value} recorded`}
            </span>
          </div>
          {activeRect.col.href ? (
            <Link
              href={activeRect.col.href}
              className="inline-flex min-h-[32px] shrink-0 items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--primary-soft)] hover:text-[var(--primary-soft-text)]"
            >
              Inspect {activeRect.col.label}
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function DeploymentActivityChart({
  deployments,
  githubDailyCommits = [],
  days,
  onChangeDays,
  summaryColumns,
  title = "Deployments & Coding Activity",
}: DeploymentActivityChartProps) {
  const supportsPipeline = Boolean(summaryColumns && summaryColumns.length > 0);

  const [chartType, setChartType] = useState<"pipeline" | "trend">(() => {
    if (!supportsPipeline) return "trend";
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("vcc_chart_view");
        if (saved === "trend" || saved === "pipeline") return saved;
      } catch {
        // Ignore storage error
      }
    }
    return "pipeline";
  });

  const [activeStageIdx, setActiveStageIdx] = useState<number>(() => {
    const highlighted = summaryColumns?.findIndex((c) => c.highlight) ?? -1;
    return highlighted >= 0 ? highlighted : 0;
  });

  const [seriesMode, setSeriesMode] = useState<
    "combined" | "deploys" | "commits"
  >("combined");
  const [replaySeed, setReplaySeed] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mq.matches);
    const timer = setTimeout(update, 0);
    mq.addEventListener("change", update);
    return () => {
      clearTimeout(timer);
      mq.removeEventListener("change", update);
    };
  }, []);

  const series = useMemo(
    () => buildTrendSeries(deployments, githubDailyCommits, days),
    [deployments, githubDailyCommits, days]
  );

  const totals = useMemo(() => {
    const deploys = series.reduce((acc, p) => acc + p.deploys, 0);
    const commits = series.reduce((acc, p) => acc + p.commits, 0);
    return { deploys, commits, total: deploys + commits };
  }, [series]);

  function handleSwitchChartType(nextType: "pipeline" | "trend") {
    setChartType(nextType);
    setReplaySeed((s) => s + 1);
    try {
      localStorage.setItem("vcc_chart_view", nextType);
    } catch {
      // Ignore storage error
    }
  }

  const activeView = supportsPipeline ? chartType : "trend";

  return (
    <section className="panel-elevated flex h-full flex-col justify-between rounded-[22px] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-[var(--foreground)]">
              {title}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--muted)]">
              {totals.deploys} Vercel deploys and {totals.commits} GitHub
              commits in last {days} days
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Switcher between Pipeline Funnel Chart and Daily Trend Area Chart */}
            {supportsPipeline ? (
              <div
                role="group"
                aria-label="Chart visualization style"
                className="inline-flex rounded-full border border-[var(--border)] bg-[var(--surface-muted)] p-1"
              >
                <button
                  type="button"
                  onClick={() => handleSwitchChartType("pipeline")}
                  aria-pressed={activeView === "pipeline"}
                  className={`min-h-[32px] rounded-full px-3 text-xs font-medium transition-colors ${
                    activeView === "pipeline"
                      ? "bg-[#18181B] text-white dark:bg-[#F4F4F5] dark:text-[#18181B]"
                      : "text-[var(--muted)] hover:text-[var(--foreground)]"
                  }`}
                >
                  Pipeline
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchChartType("trend")}
                  aria-pressed={activeView === "trend"}
                  className={`min-h-[32px] rounded-full px-3 text-xs font-medium transition-colors ${
                    activeView === "trend"
                      ? "bg-[#18181B] text-white dark:bg-[#F4F4F5] dark:text-[#18181B]"
                      : "text-[var(--muted)] hover:text-[var(--foreground)]"
                  }`}
                >
                  Trend
                </button>
              </div>
            ) : null}

            {activeView === "trend" ? (
              <div
                role="group"
                aria-label="Chart series mode"
                className="inline-flex rounded-full border border-[var(--border)] bg-[var(--surface-muted)] p-1"
              >
                {(
                  [
                    { id: "combined", label: "All" },
                    { id: "deploys", label: "Vercel" },
                    { id: "commits", label: "GitHub" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setSeriesMode(opt.id);
                      setReplaySeed((s) => s + 1);
                    }}
                    aria-pressed={seriesMode === opt.id}
                    className={`min-h-[32px] rounded-full px-3 text-xs font-medium transition-colors ${
                      seriesMode === opt.id
                        ? "bg-[var(--surface)] text-[var(--foreground)] shadow-xs"
                        : "text-[var(--muted)] hover:text-[var(--foreground)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            ) : null}

            <div
              role="group"
              aria-label="Trend time range"
              className="inline-flex rounded-full border border-[var(--border)] bg-[var(--surface-muted)] p-1"
            >
              {([7, 30] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => {
                    onChangeDays(option);
                    setReplaySeed((s) => s + 1);
                  }}
                  aria-pressed={days === option}
                  className={`min-h-[32px] rounded-full px-3 text-xs font-medium transition-colors ${
                    days === option
                      ? "bg-[var(--surface)] text-[var(--foreground)] shadow-xs"
                      : "text-[var(--muted)] hover:text-[var(--foreground)]"
                  }`}
                >
                  {option}d
                </button>
              ))}
            </div>

            <Link
              href="/deployments"
              aria-label="Open deployments page"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] text-xs font-semibold text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
            >
              ...
            </Link>
          </div>
        </div>

        {/* 5 Interactive Stage Header Columns */}
        {summaryColumns && summaryColumns.length > 0 ? (
          <div className="mt-5 grid grid-cols-2 gap-2 border-b border-[var(--border)] pb-3 sm:grid-cols-5">
            {summaryColumns.map((col, idx) => {
              const isSelected =
                activeView === "pipeline" ? activeStageIdx === idx : col.highlight;
              return (
                <button
                  key={col.label}
                  type="button"
                  onClick={() => {
                    setActiveStageIdx(idx);
                    if (activeView !== "pipeline") {
                      handleSwitchChartType("pipeline");
                    }
                  }}
                  className={`rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-[var(--surface-muted)] ${
                    isSelected ? "bg-[var(--surface-muted)]/70" : ""
                  }`}
                >
                  <p
                    className={`truncate text-[11px] font-medium ${
                      isSelected
                        ? "text-[var(--foreground)]"
                        : "text-[var(--muted)]"
                    }`}
                  >
                    {col.label}
                  </p>
                  <p
                    className={`mt-1 text-xl font-semibold tracking-tight tabular-nums ${
                      isSelected
                        ? "text-[var(--foreground)]"
                        : "text-[var(--muted)]"
                    }`}
                  >
                    {col.displayValue ?? col.value}
                  </p>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {activeView === "pipeline" && summaryColumns ? (
        <SteppedPipelineChart
          columns={summaryColumns}
          activeIndex={activeStageIdx}
          onSelectIndex={setActiveStageIdx}
        />
      ) : (
        <>
          {totals.total === 0 ? (
            <div className="mt-6 flex h-52 items-center justify-center rounded-[16px] border border-dashed border-[var(--border)] bg-[var(--surface-muted)]/60 p-4 text-center">
              <p className="text-sm text-[var(--muted)]">
                No Vercel deployments or GitHub commits recorded in the last{" "}
                {days} days.
              </p>
            </div>
          ) : (
            <div className="mt-4 h-56 w-full sm:h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  key={`${days}-${seriesMode}-${replaySeed}`}
                  data={series}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <defs>
                    <pattern
                      id="zentraBlueStripes"
                      width="8"
                      height="8"
                      patternTransform="rotate(42 0 0)"
                      patternUnits="userSpaceOnUse"
                    >
                      <rect
                        width="8"
                        height="8"
                        fill="#2563EB"
                        fillOpacity="0.22"
                      />
                      <line
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="8"
                        stroke="#2563EB"
                        strokeOpacity="0.48"
                        strokeWidth="2.5"
                      />
                    </pattern>
                    <linearGradient
                      id="zentraRoseFill"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="var(--chart-github)"
                        stopOpacity={0.22}
                      />
                      <stop
                        offset="95%"
                        stopColor="var(--chart-github)"
                        stopOpacity={0.02}
                      />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    horizontal={false}
                    vertical={true}
                    stroke="var(--border)"
                    strokeOpacity={0.8}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: "var(--muted)", fontSize: 11 }}
                    tickLine={false}
                    axisLine={{ stroke: "var(--border)" }}
                    minTickGap={days === 30 ? 20 : 6}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: "var(--muted)", fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    content={<ZentraTooltip />}
                    cursor={{
                      stroke: "var(--chart-vercel)",
                      strokeWidth: 1.5,
                      strokeDasharray: "4 4",
                    }}
                  />

                  {seriesMode !== "commits" ? (
                    <Area
                      type="monotone"
                      dataKey="deploys"
                      name="Vercel Deploys"
                      stroke="var(--chart-vercel)"
                      strokeWidth={2.5}
                      fill="url(#zentraBlueStripes)"
                      activeDot={{
                        r: 6,
                        fill: "var(--chart-vercel)",
                        stroke: "#FFFFFF",
                        strokeWidth: 2.5,
                      }}
                      isAnimationActive={!reducedMotion}
                      animationDuration={1100}
                      animationEasing="ease-out"
                    />
                  ) : null}

                  {seriesMode !== "deploys" ? (
                    <Area
                      type="monotone"
                      dataKey="commits"
                      name="GitHub Commits"
                      stroke="var(--chart-github)"
                      strokeWidth={2.3}
                      fill="url(#zentraRoseFill)"
                      activeDot={{
                        r: 6,
                        fill: "var(--chart-github)",
                        stroke: "#FFFFFF",
                        strokeWidth: 2.5,
                      }}
                      isAnimationActive={!reducedMotion}
                      animationDuration={1300}
                      animationEasing="ease-out"
                    />
                  ) : null}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3 text-xs text-[var(--muted)]">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-full bg-[var(--chart-vercel)]"
                />
                Vercel Deploys ({totals.deploys})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-full bg-[var(--chart-github)]"
                />
                GitHub Commits ({totals.commits})
              </span>
            </div>
            <span>Hover chart for daily breakdown</span>
          </div>
        </>
      )}
    </section>
  );
}

export function GitHubStepTrendChart({
  dailyCommits,
  days,
}: {
  dailyCommits: GitHubDailyCommitPoint[];
  days: 7 | 30;
}) {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mq.matches);
    const timer = setTimeout(update, 0);
    mq.addEventListener("change", update);
    return () => {
      clearTimeout(timer);
      mq.removeEventListener("change", update);
    };
  }, []);

  const data = useMemo(() => {
    return dailyCommits.slice(-Math.min(days, 14)).map((d) => ({
      label: new Intl.DateTimeFormat(undefined, {
        month: "short",
        day: "numeric",
      }).format(new Date(d.dateKey)),
      commits: d.commits,
    }));
  }, [dailyCommits, days]);

  const peak = data.reduce(
    (best, item) => (item.commits > best.commits ? item : best),
    { label: "-", commits: 0 }
  );

  return (
    <section className="panel-elevated flex h-full flex-col justify-between rounded-[22px] border border-[var(--border)] bg-[var(--surface)] p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold tracking-tight text-[var(--foreground)]">
          Coding Rhythm
        </h2>
        <Link
          href="/github"
          aria-label="Open GitHub page"
          className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] text-xs font-semibold text-[var(--muted)] hover:bg-[var(--surface-muted)]"
        >
          ...
        </Link>
      </div>

      <div className="mt-2 flex justify-center">
        <span className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1 text-[11px] font-semibold text-[var(--foreground)] tabular-nums">
          Peak: {peak.commits} commits
        </span>
      </div>

      {data.length === 0 ? (
        <div className="mt-4 flex h-36 items-center justify-center text-center text-xs text-[var(--muted)]">
          Connect GitHub to view daily step trend
        </div>
      ) : (
        <div className="mt-2 h-40 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={data}
              margin={{ top: 8, right: 6, left: 6, bottom: 0 }}
            >
              <defs>
                <linearGradient id="stepRoseFill" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor="var(--chart-github)"
                    stopOpacity={0.25}
                  />
                  <stop
                    offset="100%"
                    stopColor="var(--chart-github)"
                    stopOpacity={0.02}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid
                horizontal={false}
                vertical={true}
                stroke="var(--chart-github)"
                strokeOpacity={0.14}
              />
              <XAxis
                dataKey="label"
                tick={{ fill: "var(--muted)", fontSize: 10 }}
                tickLine={false}
                axisLine={{ stroke: "var(--border)" }}
                minTickGap={16}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--surface)",
                  borderColor: "var(--border)",
                  borderRadius: "12px",
                  fontSize: "11px",
                  color: "var(--foreground)",
                }}
              />
              <Area
                type="stepAfter"
                dataKey="commits"
                name="Commits"
                stroke="var(--chart-github)"
                strokeWidth={2}
                fill="url(#stepRoseFill)"
                isAnimationActive={!reducedMotion}
                animationDuration={1000}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

export function DotMatrixMiniCard({
  title,
  value,
  deltaLabel,
  deltaSub,
  series,
  tone,
  href,
}: {
  title: string;
  value: string | number;
  deltaLabel: string;
  deltaSub: string;
  series: Array<{ label: string; count: number }>;
  tone: "green" | "blue";
  href: string;
}) {
  const maxVal = Math.max(1, ...series.map((s) => s.count));
  const peakPoint = series.reduce(
    (best, item) => (item.count > best.count ? item : best),
    { label: "-", count: 0 }
  );

  const activeDotClass =
    tone === "green" ? "bg-[#16A34A]" : "bg-[#2563EB]";
  const mutedDotClass =
    tone === "green"
      ? "bg-[#16A34A]/35 dark:bg-[#35C58A]/35"
      : "bg-[#2563EB]/35 dark:bg-[#60A5FA]/35";

  return (
    <article className="panel-elevated flex flex-col justify-between rounded-[22px] border border-[var(--border)] bg-[var(--surface)] p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold tracking-tight text-[var(--foreground)]">
          {title}
        </h2>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--muted)]">
            Peak: {peakPoint.label}
          </span>
          <Link
            href={href}
            aria-label={`Open ${title}`}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] text-xs font-semibold text-[var(--muted)] hover:bg-[var(--surface-muted)]"
          >
            ...
          </Link>
        </div>
      </div>

      <div className="mt-4 flex items-end justify-between gap-3">
        <p className="text-[32px] font-semibold leading-none tracking-[-0.03em] text-[var(--foreground)] tabular-nums">
          {value}
        </p>

        {/* Dot-Matrix Spark Visualization matching Zentra Transactions & Customers */}
        <div
          aria-hidden="true"
          className="flex items-end gap-1.5 pb-0.5"
          title={`Peak ${peakPoint.label}: ${peakPoint.count}`}
        >
          {series.slice(-7).map((item, colIdx) => {
            const dotCount =
              item.count === 0
                ? 1
                : Math.max(1, Math.min(5, Math.ceil((item.count / maxVal) * 5)));
            const isPeak = item.count > 0 && item.count === peakPoint.count;
            return (
              <div key={`${item.label}-${colIdx}`} className="flex flex-col gap-1">
                {Array.from({ length: dotCount }).map((_, dotIdx) => (
                  <span
                    key={dotIdx}
                    className={`h-2 w-2 rounded-full transition-transform ${
                      isPeak ? activeDotClass : mutedDotClass
                    }`}
                  />
                ))}
              </div>
            );
          })}
        </div>

        <div className="text-right">
          <p className="text-[11px] text-[var(--muted)]">{deltaSub}</p>
          <p className="mt-0.5 text-base font-semibold text-[var(--foreground)] tabular-nums">
            {deltaLabel}
          </p>
        </div>
      </div>
    </article>
  );
}
