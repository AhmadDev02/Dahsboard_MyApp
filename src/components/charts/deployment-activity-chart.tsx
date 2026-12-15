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
  value: string | number;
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

export function DeploymentActivityChart({
  deployments,
  githubDailyCommits = [],
  days,
  onChangeDays,
  summaryColumns,
  title = "Deployments & Coding Activity",
}: DeploymentActivityChartProps) {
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
                      ? "bg-[#18181B] text-white dark:bg-[#F4F4F5] dark:text-[#18181B]"
                      : "text-[var(--muted)] hover:text-[var(--foreground)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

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

        {/* 5 Inline Stage Columns matching Zentra Payments Header */}
        {summaryColumns && summaryColumns.length > 0 ? (
          <div className="mt-5 grid grid-cols-2 gap-3 border-b border-[var(--border)] pb-4 sm:grid-cols-5">
            {summaryColumns.map((col) => (
              <div key={col.label} className="min-w-0">
                <p
                  className={`truncate text-[11px] font-medium ${
                    col.highlight
                      ? "text-[var(--foreground)]"
                      : "text-[var(--muted)]"
                  }`}
                >
                  {col.label}
                </p>
                <p
                  className={`mt-1 text-xl font-semibold tracking-tight tabular-nums ${
                    col.highlight
                      ? "text-[var(--foreground)]"
                      : "text-[var(--muted)]"
                  }`}
                >
                  {col.value}
                </p>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {totals.total === 0 ? (
        <div className="mt-6 flex h-52 items-center justify-center rounded-[16px] border border-dashed border-[var(--border)] bg-[var(--surface-muted)]/60 p-4 text-center">
          <p className="text-sm text-[var(--muted)]">
            No Vercel deployments or GitHub commits recorded in the last {days}{" "}
            days.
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
                  <rect width="8" height="8" fill="#2563EB" fillOpacity="0.22" />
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
