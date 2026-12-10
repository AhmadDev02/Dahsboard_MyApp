"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DeploymentSummary } from "@/lib/types";

interface DeploymentActivityChartProps {
  deployments: DeploymentSummary[];
  days: 7 | 30;
  onChangeDays: (days: 7 | 30) => void;
}

interface DailyPoint {
  dateKey: string;
  label: string;
  ready: number;
  failed: number;
  other: number;
  total: number;
}

function buildDailySeries(
  deployments: DeploymentSummary[],
  days: 7 | 30
): DailyPoint[] {
  const buckets = new Map<string, DailyPoint>();
  const now = new Date();

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const dateKey = d.toISOString().slice(0, 10);
    const label = new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
    }).format(d);
    buckets.set(dateKey, {
      dateKey,
      label,
      ready: 0,
      failed: 0,
      other: 0,
      total: 0,
    });
  }

  for (const dep of deployments) {
    if (!dep.createdAt) continue;
    const key = new Date(dep.createdAt).toISOString().slice(0, 10);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    if (dep.category === "success") {
      bucket.ready += 1;
    } else if (dep.category === "failed") {
      bucket.failed += 1;
    } else {
      bucket.other += 1;
    }
    bucket.total += 1;
  }

  return Array.from(buckets.values());
}

export function DeploymentActivityChart({
  deployments,
  days,
  onChangeDays,
}: DeploymentActivityChartProps) {
  const series = buildDailySeries(deployments, days);
  const totalInRange = series.reduce((acc, item) => acc + item.total, 0);
  const totalReady = series.reduce((acc, item) => acc + item.ready, 0);
  const totalFailed = series.reduce((acc, item) => acc + item.failed, 0);

  return (
    <section className="rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[var(--foreground)]">
            Deployments per day by outcome (Last {days} days)
          </h2>
          <p className="mt-0.5 text-xs text-[var(--muted)]">
            {totalInRange} total deployments: {totalReady} ready, {totalFailed}{" "}
            failed
          </p>
        </div>

        <div
          role="group"
          aria-label="Deployment chart time range"
          className="inline-flex rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] p-1"
        >
          {([7, 30] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => onChangeDays(option)}
              aria-pressed={days === option}
              className={`min-h-[36px] rounded-[8px] px-3 text-xs font-medium transition-colors ${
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

      {totalInRange === 0 ? (
        <div className="mt-6 flex h-52 items-center justify-center rounded-[12px] border border-dashed border-[var(--border)] bg-[var(--surface-muted)]/60 p-4 text-center">
          <p className="text-sm text-[var(--muted)]">
            No deployments recorded in the last {days} days for this scope.
          </p>
        </div>
      ) : (
        <div className="mt-4 h-56 w-full sm:h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={series}
              margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="var(--border)"
              />
              <XAxis
                dataKey="label"
                tick={{ fill: "var(--muted)", fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: "var(--border)" }}
                minTickGap={days === 30 ? 24 : 8}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: "var(--muted)", fontSize: 11 }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                cursor={{ fill: "var(--surface-muted)", opacity: 0.7 }}
                contentStyle={{
                  backgroundColor: "var(--surface)",
                  borderColor: "var(--border)",
                  borderRadius: "12px",
                  fontSize: "12px",
                  color: "var(--foreground)",
                }}
              />
              <Bar
                dataKey="ready"
                name="Ready"
                stackId="dep"
                fill="var(--success)"
                radius={[0, 0, 0, 0]}
              />
              <Bar
                dataKey="other"
                name="In progress / Canceled"
                stackId="dep"
                fill="var(--primary)"
                radius={[0, 0, 0, 0]}
              />
              <Bar
                dataKey="failed"
                name="Error"
                stackId="dep"
                fill="var(--danger)"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-[var(--border)] pt-3 text-xs text-[var(--muted)]">
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 rounded-xs bg-[var(--success)]"
          />
          Ready ({totalReady})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 rounded-xs bg-[var(--primary)]"
          />
          Building / Other ({totalInRange - totalReady - totalFailed})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 rounded-xs bg-[var(--danger)]"
          />
          Error ({totalFailed})
        </span>
      </div>
    </section>
  );
}
