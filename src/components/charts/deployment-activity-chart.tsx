"use client";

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

interface DeploymentActivityChartProps {
  deployments: DeploymentSummary[];
  githubDailyCommits?: GitHubDailyCommitPoint[];
  days: 7 | 30;
  onChangeDays: (days: 7 | 30) => void;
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

function TradeTrendTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;
  return (
    <div className="panel-elevated rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-xs">
      <p className="mb-1.5 font-medium text-[var(--muted)]">{point.dateKey}</p>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="flex items-center gap-1.5 text-[11px] text-[var(--muted)]">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full bg-[var(--chart-vercel)]"
            />
            <span>Vercel Deploys</span>
          </p>
          <p className="mt-0.5 text-sm font-semibold text-[var(--primary-soft-text)] tabular-nums">
            {point.deploys}
          </p>
        </div>
        <div>
          <p className="flex items-center gap-1.5 text-[11px] text-[var(--muted)]">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full bg-[var(--chart-github)]"
            />
            <span>GitHub Commits</span>
          </p>
          <p className="mt-0.5 text-sm font-semibold text-[var(--chart-github-text)] tabular-nums">
            {point.commits}
          </p>
        </div>
      </div>
    </div>
  );
}

export function DeploymentActivityChart({
  deployments,
  githubDailyCommits = [],
  days,
  onChangeDays,
}: DeploymentActivityChartProps) {
  const [seriesMode, setSeriesMode] = useState<"combined" | "deploys" | "commits">(
    "combined"
  );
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
    const ready = series.reduce((acc, p) => acc + p.ready, 0);
    const failed = series.reduce((acc, p) => acc + p.failed, 0);
    return {
      deploys,
      commits,
      ready,
      failed,
      total: deploys + commits,
    };
  }, [series]);

  return (
    <section className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[var(--foreground)] sm:text-lg">
            Coding &amp; Deployment Trend (Last {days} days)
          </h2>
          <p className="mt-0.5 text-xs text-[var(--muted)]">
            {totals.deploys} Vercel deploys ({totals.ready} ready,{" "}
            {totals.failed} failed) and {totals.commits} GitHub commits
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Chart series mode"
            className="inline-flex rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] p-1"
          >
            {(
              [
                { id: "combined", label: "All" },
                { id: "deploys", label: "Deploys" },
                { id: "commits", label: "Commits" },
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
                className={`min-h-[34px] rounded-[7px] px-2.5 text-xs font-medium transition-colors ${
                  seriesMode === opt.id
                    ? "bg-[var(--surface)] text-[var(--foreground)] shadow-xs"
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
            className="inline-flex rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] p-1"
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
                className={`min-h-[34px] rounded-[7px] px-3 text-xs font-medium transition-colors ${
                  days === option
                    ? "bg-[var(--surface)] text-[var(--foreground)] shadow-xs"
                    : "text-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
              >
                {option}d
              </button>
            ))}
          </div>
        </div>
      </div>

      {totals.total === 0 ? (
        <div className="mt-6 flex h-56 items-center justify-center rounded-[14px] border border-dashed border-[var(--border)] bg-[var(--surface-muted)]/60 p-4 text-center">
          <p className="text-sm text-[var(--muted)]">
            No Vercel deployments or GitHub commits recorded in the last {days}{" "}
            days.
          </p>
        </div>
      ) : (
        <div className="mt-4 h-60 w-full sm:h-72">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              key={`${days}-${seriesMode}-${replaySeed}`}
              data={series}
              margin={{ top: 12, right: 12, left: -18, bottom: 0 }}
            >
              <defs>
                <linearGradient id="vercelBlueFill" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor="var(--chart-vercel)"
                    stopOpacity={0.32}
                  />
                  <stop
                    offset="95%"
                    stopColor="var(--chart-vercel)"
                    stopOpacity={0.02}
                  />
                </linearGradient>
                <linearGradient id="githubAmberFill" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor="var(--chart-github)"
                    stopOpacity={0.28}
                  />
                  <stop
                    offset="95%"
                    stopColor="var(--chart-github)"
                    stopOpacity={0.01}
                  />
                </linearGradient>
              </defs>

              <CartesianGrid
                horizontal={false}
                vertical={true}
                stroke="var(--border)"
                strokeOpacity={0.75}
              />
              <XAxis
                dataKey="label"
                tick={{ fill: "var(--muted)", fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: "var(--border)" }}
                minTickGap={days === 30 ? 22 : 6}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: "var(--muted)", fontSize: 11 }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                content={<TradeTrendTooltip />}
                cursor={{
                  stroke: "var(--chart-vercel)",
                  strokeWidth: 1.2,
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
                  fill="url(#vercelBlueFill)"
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
                  strokeWidth={2.4}
                  strokeDasharray={seriesMode === "combined" ? "6 3" : undefined}
                  fill="url(#githubAmberFill)"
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

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-3 text-xs text-[var(--muted)]">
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
        <span>Hover chart points for daily breakdown</span>
      </div>
    </section>
  );
}
