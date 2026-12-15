"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  DeploymentActivityChart,
  DotMatrixMiniCard,
  GitHubStepTrendChart,
} from "@/components/charts/deployment-activity-chart";
import {
  BranchIcon,
  ExternalLinkIcon,
  GlobeIcon,
  RefreshIcon,
} from "@/components/icons";
import { useApp } from "@/components/providers/app-provider";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  EmptyStateCard,
  ErrorStateCard,
  LoadingDashboardSkeleton,
  PartialWarningBanner,
  SignInRequiredPanel,
} from "@/components/ui/view-states";
import {
  formatBytes,
  formatDateTimeWithZone,
  formatDuration,
  formatFrameworkName,
  formatRelativeTime,
} from "@/lib/format";
import type {
  BillingUsageSummary,
  DeploymentSummary,
  GitHubOverviewData,
  ProjectSummary,
  StorageOverviewResponse,
  VercelTeam,
} from "@/lib/types";

interface OverviewApiPayload {
  scope: {
    teamId: string;
    accountLabel: string;
    days: 7 | 30;
  };
  teams: VercelTeam[];
  projects: ProjectSummary[];
  deployments: DeploymentSummary[];
  billing: BillingUsageSummary;
  storage: StorageOverviewResponse;
  github?: GitHubOverviewData;
  partialErrors: string[];
  syncedAt: string;
}

export default function OverviewPage() {
  const {
    session,
    sessionLoading,
    selectedTeamId,
    setSelectedTeamId,
    timeRange,
    setTimeRange,
    globalSearch,
    refreshCounter,
    triggerRefresh,
    updateTeams,
    setConnectionHealth,
    teams,
  } = useApp();

  const [data, setData] = useState<OverviewApiPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    if (!session.authenticated) {
      setData(null);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        teamId: selectedTeamId,
        days: String(timeRange),
      });
      const res = await fetch(`/api/vercel/overview?${params.toString()}`, {
        cache: "no-store",
      });
      const payload = await res.json();

      if (!res.ok) {
        setError(payload.error || `Failed to load overview (${res.status})`);
        setConnectionHealth({
          state:
            res.status === 401
              ? "unauthorized"
              : res.status === 429
                ? "rate_limited"
                : "error",
          message: payload.error || "API request failed",
          checkedAt: new Date().toISOString(),
        });
        return;
      }

      const typed = payload as OverviewApiPayload;
      setData(typed);
      updateTeams(typed.teams);
      setConnectionHealth({
        state: "connected",
        message: "Connected to Vercel and GitHub APIs.",
        checkedAt: typed.syncedAt,
      });
    } catch {
      setError("Network error while fetching dashboard overview.");
      setConnectionHealth({
        state: "error",
        message: "Network error reaching server.",
        checkedAt: new Date().toISOString(),
      });
    } finally {
      setLoading(false);
    }
  }, [
    session.authenticated,
    selectedTeamId,
    timeRange,
    updateTeams,
    setConnectionHealth,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadOverview();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadOverview, refreshCounter]);

  const filteredProjects = useMemo(() => {
    const list = data?.projects ?? [];
    const q = globalSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.productionDomain ?? "").toLowerCase().includes(q) ||
        (p.framework ?? "").toLowerCase().includes(q)
    );
  }, [data?.projects, globalSearch]);

  const filteredRepos = useMemo(() => {
    const list = data?.github?.repos ?? [];
    const q = globalSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        (r.language ?? "").toLowerCase().includes(q) ||
        (r.description ?? "").toLowerCase().includes(q)
    );
  }, [data?.github?.repos, globalSearch]);

  const metrics = useMemo(() => {
    const projects = data?.projects ?? [];
    const deployments = data?.deployments ?? [];

    let readyProjects = 0;
    let buildingProjects = 0;
    let errorProjects = 0;

    for (const p of projects) {
      const cat = p.latestDeployment?.category;
      if (cat === "success") readyProjects += 1;
      else if (cat === "in_progress") buildingProjects += 1;
      else if (cat === "failed") errorProjects += 1;
    }

    const readyDeployments = deployments.filter(
      (d) => d.category === "success"
    ).length;
    const failedDeployments = deployments.filter(
      (d) => d.category === "failed"
    ).length;

    const githubCommitsTotal = (data?.github?.dailyCommits ?? []).reduce(
      (acc, d) => acc + d.commits,
      0
    );

    const readyPct =
      projects.length > 0
        ? Math.round((readyProjects / projects.length) * 100)
        : 0;

    const deploySuccessPct =
      deployments.length > 0
        ? Math.round((readyDeployments / deployments.length) * 100)
        : 0;

    // 7-day daily deploy counts for dot matrix
    const deployDailyMap = new Map<string, { label: string; count: number }>();
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = new Intl.DateTimeFormat(undefined, {
        weekday: "short",
      }).format(d);
      deployDailyMap.set(key, { label, count: 0 });
    }
    for (const dep of deployments) {
      if (!dep.createdAt) continue;
      const key = new Date(dep.createdAt).toISOString().slice(0, 10);
      const entry = deployDailyMap.get(key);
      if (entry) entry.count += 1;
    }

    const commitSeries = (data?.github?.dailyCommits ?? [])
      .slice(-7)
      .map((item) => ({
        label: new Intl.DateTimeFormat(undefined, {
          weekday: "short",
        }).format(new Date(item.dateKey)),
        count: item.commits,
      }));

    return {
      totalProjects: projects.length,
      readyProjects,
      buildingProjects,
      errorProjects,
      readyPct,
      totalDeployments: deployments.length,
      readyDeployments,
      failedDeployments,
      deploySuccessPct,
      githubReposCount: data?.github?.repos.length ?? 0,
      githubCommitsTotal,
      deployDailySeries: Array.from(deployDailyMap.values()),
      commitDailySeries: commitSeries,
    };
  }, [data]);

  if (sessionLoading) {
    return <LoadingDashboardSkeleton label="Checking sign-in session..." />;
  }

  if (!session.authenticated) {
    return <SignInRequiredPanel sectionTitle="My AhDev App Dashboard" />;
  }

  const accountLabel =
    data?.scope.accountLabel ||
    session.user?.name ||
    session.user?.username ||
    "";

  const github = data?.github;

  const maxBarBase = Math.max(
    1,
    metrics.readyProjects,
    metrics.totalDeployments,
    metrics.githubCommitsTotal
  );

  return (
    <div className="space-y-5">
      {/* Zentra-Style Overview Header Row */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-[var(--foreground)] sm:text-[34px]">
            Overview
          </h1>
          <span className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--muted)]">
            My AhDev App Dashboard
            {accountLabel ? ` · ${accountLabel}` : ""}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {teams.length > 0 ? (
            <div>
              <label htmlFor="overview-team-select" className="sr-only">
                Select Vercel scope
              </label>
              <select
                id="overview-team-select"
                value={selectedTeamId}
                onChange={(e) => setSelectedTeamId(e.target.value)}
                className="min-h-[40px] rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--foreground)]"
              >
                <option value="personal">Personal Account</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div
            role="group"
            aria-label="Activity date range"
            className="inline-flex rounded-full border border-[var(--border)] bg-[var(--surface)] p-1"
          >
            {([7, 30] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setTimeRange(option)}
                aria-pressed={timeRange === option}
                className={`min-h-[32px] rounded-full px-3 text-xs font-medium transition-colors ${
                  timeRange === option
                    ? "bg-[#18181B] text-white dark:bg-[#F4F4F5] dark:text-[#18181B]"
                    : "text-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
              >
                Last {option}d
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={triggerRefresh}
            disabled={loading}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)] disabled:opacity-60"
          >
            <RefreshIcon className="h-3.5 w-3.5" />
            <span>{loading ? "Syncing..." : "Refresh"}</span>
          </button>
        </div>
      </section>

      {data?.partialErrors && data.partialErrors.length > 0 ? (
        <PartialWarningBanner warnings={data.partialErrors} />
      ) : null}

      {loading && !data ? (
        <LoadingDashboardSkeleton />
      ) : error && !data ? (
        <ErrorStateCard message={error} onRetry={loadOverview} />
      ) : data ? (
        <>
          {/* Row 1: Hero Trend Card (7 cols) + Active Volume Striped Progress Card (5 cols) */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <DeploymentActivityChart
                deployments={data.deployments}
                githubDailyCommits={github?.dailyCommits ?? []}
                days={timeRange}
                onChangeDays={setTimeRange}
                title="Deployments & Coding"
                summaryColumns={[
                  {
                    label: "Total Projects",
                    value: metrics.totalProjects,
                    detail: `${metrics.readyProjects} production ready`,
                    href: "/projects",
                  },
                  {
                    label: "Prod Ready",
                    value: metrics.readyProjects,
                    detail: `${metrics.readyPct}% ready rate`,
                    href: "/projects",
                    highlight: true,
                  },
                  {
                    label: `Deploys (${timeRange}d)`,
                    value: metrics.totalDeployments,
                    detail: `${metrics.readyDeployments} ready, ${metrics.failedDeployments} failed`,
                    href: "/deployments",
                  },
                  {
                    label: "GitHub Repos",
                    value: github?.configured ? metrics.githubReposCount : 0,
                    displayValue: github?.configured
                      ? metrics.githubReposCount
                      : "-",
                    detail: github?.configured
                      ? `Synced from @${github.user?.login ?? "github"}`
                      : "Connect GitHub account",
                    href: "/github",
                  },
                  {
                    label: `Commits (${timeRange}d)`,
                    value: github?.configured ? metrics.githubCommitsTotal : 0,
                    displayValue: github?.configured
                      ? metrics.githubCommitsTotal
                      : "-",
                    detail: github?.configured
                      ? `Across active repos (${timeRange}d)`
                      : "Connect GitHub account",
                    href: "/github",
                  },
                ]}
              />
            </div>

            <section
              aria-labelledby="active-volume-title"
              className="panel-elevated flex flex-col justify-between rounded-[22px] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 lg:col-span-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2
                    id="active-volume-title"
                    className="text-lg font-semibold tracking-tight text-[var(--foreground)]"
                  >
                    Active Output
                  </h2>
                  <Link
                    href="/projects"
                    aria-label="View all projects"
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] text-xs font-semibold text-[var(--muted)] hover:bg-[var(--surface-muted)]"
                  >
                    ...
                  </Link>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <p className="text-[38px] font-semibold leading-none tracking-[-0.035em] text-[var(--foreground)] tabular-nums sm:text-[42px]">
                    {metrics.readyProjects}/{metrics.totalProjects}
                  </p>
                  <span className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--success-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--success-text)] tabular-nums">
                    {metrics.readyPct}% Ready
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-[var(--muted)]">
                  Production apps online and synced activity in last{" "}
                  {timeRange} days
                </p>

                <div className="mt-6 space-y-5">
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[var(--muted)]">
                        Production Ready Apps
                      </span>
                      <span className="text-sm font-semibold text-[var(--foreground)] tabular-nums">
                        {metrics.readyProjects} apps
                      </span>
                    </div>
                    <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
                      <div
                        className="striped-bar-green h-full rounded-full"
                        style={{
                          width: `${Math.max(
                            6,
                            Math.round((metrics.readyProjects / maxBarBase) * 100)
                          )}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[var(--muted)]">
                        Vercel Deployments ({timeRange}d)
                      </span>
                      <span className="text-sm font-semibold text-[var(--foreground)] tabular-nums">
                        {metrics.totalDeployments} builds
                      </span>
                    </div>
                    <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
                      <div
                        className="striped-bar-blue h-full rounded-full"
                        style={{
                          width: `${Math.max(
                            6,
                            Math.round(
                              (metrics.totalDeployments / maxBarBase) * 100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[var(--muted)]">
                        GitHub Commits ({timeRange}d)
                      </span>
                      <span className="text-sm font-semibold text-[var(--foreground)] tabular-nums">
                        {github?.configured
                          ? `${metrics.githubCommitsTotal} commits`
                          : "Not linked"}
                      </span>
                    </div>
                    <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
                      <div
                        className="striped-bar-rose h-full rounded-full"
                        style={{
                          width: `${
                            github?.configured
                              ? Math.max(
                                  6,
                                  Math.round(
                                    (metrics.githubCommitsTotal / maxBarBase) *
                                      100
                                  )
                                )
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {data.syncedAt ? (
                <p
                  title={formatDateTimeWithZone(data.syncedAt)}
                  className="mt-5 border-t border-[var(--border)] pt-3 text-[11px] text-[var(--muted)]"
                >
                  Last updated {formatRelativeTime(data.syncedAt)}
                </p>
              ) : null}
            </section>
          </div>

          {/* Row 2: Pink Step-Line (3 cols) + 2 Dot-Matrix Cards (5 cols) + Warm Insight Mesh Card (4 cols) */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-3">
              <GitHubStepTrendChart
                dailyCommits={github?.dailyCommits ?? []}
                days={timeRange}
              />
            </div>

            <div className="flex flex-col gap-4 lg:col-span-5">
              <DotMatrixMiniCard
                title="Vercel Builds"
                value={metrics.totalDeployments}
                deltaSub="Ready rate"
                deltaLabel={`${metrics.deploySuccessPct}%`}
                series={metrics.deployDailySeries}
                tone="green"
                href="/deployments"
              />
              <DotMatrixMiniCard
                title="GitHub Repositories"
                value={
                  github?.configured ? metrics.githubReposCount : "Not linked"
                }
                deltaSub="Blob inventory"
                deltaLabel={
                  !data.storage.configured
                    ? "Not set"
                    : data.storage.totalBytes !== null
                      ? formatBytes(data.storage.totalBytes)
                      : "Pending"
                }
                series={
                  metrics.commitDailySeries.length > 0
                    ? metrics.commitDailySeries
                    : metrics.deployDailySeries
                }
                tone="blue"
                href="/github"
              />
            </div>

            <section
              aria-labelledby="insights-highlight-title"
              className="insight-mesh-card panel-elevated flex flex-col justify-between rounded-[22px] p-6 text-white lg:col-span-4"
            >
              <div>
                <span className="inline-flex items-center rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-medium text-white backdrop-blur-xs">
                  Insights
                </span>
                <p className="mt-6 text-[44px] font-semibold leading-none tracking-[-0.03em] text-white tabular-nums">
                  {metrics.deploySuccessPct}%
                </p>
                <h2
                  id="insights-highlight-title"
                  className="mt-3 text-base font-medium leading-snug text-white"
                >
                  Deployment success rate across {metrics.totalDeployments}{" "}
                  builds in the last {timeRange} days.
                </h2>
                <p className="mt-2.5 text-xs leading-relaxed text-white/85">
                  {metrics.readyProjects} production apps are Ready, with{" "}
                  {metrics.failedDeployments} failed builds and{" "}
                  {github?.configured
                    ? `${metrics.githubCommitsTotal} GitHub commits across ${metrics.githubReposCount} repositories.`
                    : "GitHub awaiting connection."}
                </p>
              </div>

              <div className="mt-6 flex items-center gap-2 pt-2">
                <Link
                  href="/github"
                  className="inline-flex min-h-[38px] items-center rounded-full bg-white/15 px-3.5 text-xs font-medium text-white transition-colors hover:bg-white/25"
                >
                  Explore Git Logs
                </Link>
                <Link
                  href="/storage"
                  className="inline-flex min-h-[38px] items-center rounded-full border border-white/25 px-3.5 text-xs font-medium text-white transition-colors hover:bg-white/15"
                >
                  Blob Storage
                </Link>
              </div>
            </section>
          </div>

          {/* Row 3: Live Projects, Recent Git Commits & Recent Deployments */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <section
              aria-labelledby="projects-overview-title"
              className="panel-elevated rounded-[22px] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 lg:col-span-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2
                    id="projects-overview-title"
                    className="text-base font-semibold text-[var(--foreground)]"
                  >
                    Active Vercel Projects
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--muted)]">
                    Production domains and latest deployment state
                  </p>
                </div>
                <Link
                  href="/projects"
                  className="inline-flex min-h-[36px] items-center rounded-full border border-[var(--border)] px-3.5 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
                >
                  All projects ({filteredProjects.length})
                </Link>
              </div>

              {filteredProjects.length === 0 ? (
                <div className="mt-4">
                  <EmptyStateCard
                    title="No projects found for this account or team"
                    description={
                      globalSearch
                        ? "Try clearing your search filter or switching to another team scope."
                        : "Create a project in Vercel or switch team scope in the header."
                    }
                  />
                </div>
              ) : (
                <div className="mt-4 divide-y divide-[var(--border)]">
                  {filteredProjects.slice(0, 6).map((project) => (
                    <div
                      key={project.id}
                      className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/projects/${encodeURIComponent(project.id)}`}
                            className="truncate text-sm font-semibold text-[var(--foreground)] hover:text-[var(--primary)]"
                          >
                            {project.name}
                          </Link>
                          <span className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--muted)]">
                            {formatFrameworkName(project.framework)}
                          </span>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
                          {project.productionDomain ? (
                            <span className="inline-flex items-center gap-1 truncate">
                              <GlobeIcon className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">
                                {project.productionDomain}
                              </span>
                            </span>
                          ) : (
                            <span>No production domain</span>
                          )}

                          {project.productionBranch ? (
                            <span className="inline-flex items-center gap-1">
                              <BranchIcon className="h-3.5 w-3.5 shrink-0" />
                              <span>{project.productionBranch}</span>
                            </span>
                          ) : null}

                          {project.latestDeployment ? (
                            <span>
                              {formatRelativeTime(
                                project.latestDeployment.createdAt
                              )}
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge state={project.latestDeployment?.state} />
                        {project.productionDomain ? (
                          <a
                            href={`https://${project.productionDomain}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open ${project.name} production site`}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[var(--border)] px-3 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
                          >
                            <span>Visit</span>
                            <ExternalLinkIcon className="h-3.5 w-3.5" />
                          </a>
                        ) : null}
                        <a
                          href={project.vercelUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[36px] items-center rounded-full border border-[var(--border)] px-3 text-xs font-medium text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
                        >
                          Vercel
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section
              aria-labelledby="git-logs-summary-title"
              className="panel-elevated flex flex-col gap-5 rounded-[22px] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 lg:col-span-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2
                    id="git-logs-summary-title"
                    className="text-base font-semibold text-[var(--foreground)]"
                  >
                    Recent Git Commits &amp; Repos
                  </h2>
                  <Link
                    href="/github"
                    className="text-xs font-medium text-[var(--primary-soft-text)] hover:underline"
                  >
                    View all
                  </Link>
                </div>

                {!github?.configured ? (
                  <div className="mt-3 rounded-[14px] border border-dashed border-[var(--border)] bg-[var(--surface-muted)] p-4">
                    <p className="text-xs font-medium text-[var(--foreground)]">
                      GitHub is not connected yet
                    </p>
                    <Link
                      href="/github"
                      className="mt-2.5 inline-flex min-h-[38px] items-center rounded-full bg-[#18181B] px-4 text-xs font-medium text-white dark:bg-[#F4F4F5] dark:text-[#18181B]"
                    >
                      Connect GitHub
                    </Link>
                  </div>
                ) : (
                  <>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {filteredRepos.slice(0, 4).map((repo) => (
                        <Link
                          key={repo.id}
                          href={`/github?repo=${encodeURIComponent(
                            repo.fullName
                          )}`}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1 text-xs font-medium text-[var(--foreground)] hover:border-[var(--primary)]"
                        >
                          <span>{repo.name}</span>
                          <span className="text-[11px] text-[var(--muted)]">
                            {repo.language ?? "Code"}
                          </span>
                        </Link>
                      ))}
                    </div>

                    <ul className="mt-4 divide-y divide-[var(--border)] text-xs">
                      {github.recentCommits.slice(0, 5).map((commit) => (
                        <li
                          key={commit.sha}
                          className="py-2.5 first:pt-0 last:pb-0"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate font-semibold text-[var(--foreground)]">
                              {commit.repoFullName.split("/")[1] ??
                                commit.repoFullName}
                            </span>
                            <a
                              href={commit.htmlUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-mono-code shrink-0 rounded-full bg-[var(--primary-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--primary-soft-text)] hover:underline"
                            >
                              {commit.shortSha}
                            </a>
                          </div>
                          <p className="mt-1 truncate text-[var(--muted)]">
                            {commit.message}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                            {commit.authorName} ·{" "}
                            {formatRelativeTime(commit.date)}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            </section>

            {/* Full-width Recent Deployments Table */}
            <section
              aria-labelledby="recent-deployments-title"
              className="panel-elevated rounded-[22px] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 lg:col-span-12"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2
                    id="recent-deployments-title"
                    className="text-base font-semibold text-[var(--foreground)]"
                  >
                    Recent Vercel Deployments
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--muted)]">
                    Latest builds across all projects in this scope
                  </p>
                </div>
                <Link
                  href="/deployments"
                  className="inline-flex min-h-[36px] items-center rounded-full border border-[var(--border)] px-3.5 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
                >
                  View all deployments
                </Link>
              </div>

              {data.deployments.length === 0 ? (
                <div className="mt-4">
                  <EmptyStateCard
                    title="No recent deployments"
                    description={`No deployments were returned for the last ${timeRange} days.`}
                  />
                </div>
              ) : (
                <>
                  <div className="mt-4 hidden overflow-x-auto md:block">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                          <th className="py-2.5 pr-4 font-medium">Project</th>
                          <th className="py-2.5 pr-4 font-medium">
                            Commit / Branch
                          </th>
                          <th className="py-2.5 pr-4 font-medium">
                            Environment
                          </th>
                          <th className="py-2.5 pr-4 font-medium">Status</th>
                          <th className="py-2.5 pr-4 font-medium">Created</th>
                          <th className="py-2.5 pr-4 font-medium">Duration</th>
                          <th className="py-2.5 text-right font-medium">
                            Deployment
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border)]">
                        {data.deployments.slice(0, 8).map((dep) => (
                          <tr
                            key={dep.id}
                            className="hover:bg-[var(--surface-muted)]/60"
                          >
                            <td className="py-3 pr-4 font-semibold text-[var(--foreground)]">
                              {dep.name}
                            </td>
                            <td className="max-w-[260px] py-3 pr-4 text-[var(--muted)]">
                              <p className="truncate text-[var(--foreground)]">
                                {dep.commitMessage || "Manual or CLI deploy"}
                              </p>
                              <p className="mt-0.5 truncate font-mono-code text-[11px]">
                                {dep.branch ?? "no-branch"}
                                {dep.commitSha ? ` · ${dep.commitSha}` : ""}
                              </p>
                            </td>
                            <td className="py-3 pr-4 capitalize text-[var(--muted)]">
                              {dep.target ?? "preview"}
                            </td>
                            <td className="py-3 pr-4">
                              <StatusBadge state={dep.state} />
                            </td>
                            <td
                              className="py-3 pr-4 text-[var(--muted)] tabular-nums"
                              title={formatDateTimeWithZone(dep.createdAt)}
                            >
                              {formatRelativeTime(dep.createdAt)}
                            </td>
                            <td className="py-3 pr-4 text-[var(--muted)] tabular-nums">
                              {dep.durationMs !== null
                                ? formatDuration(dep.durationMs)
                                : "Unavailable"}
                            </td>
                            <td className="py-3 text-right">
                              {dep.url ? (
                                <a
                                  href={dep.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-medium text-[var(--primary-soft-text)] hover:underline"
                                >
                                  <span>Open</span>
                                  <ExternalLinkIcon className="h-3.5 w-3.5" />
                                </a>
                              ) : (
                                <span className="text-[var(--muted)]">
                                  None
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-4 space-y-3 md:hidden">
                    {data.deployments.slice(0, 6).map((dep) => (
                      <article
                        key={dep.id}
                        className="rounded-[16px] border border-[var(--border)] bg-[var(--surface-muted)]/60 p-3.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[var(--foreground)]">
                              {dep.name}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-[var(--muted)]">
                              {dep.commitMessage || "Manual or CLI deploy"}
                            </p>
                          </div>
                          <StatusBadge state={dep.state} />
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted)]">
                          <span className="capitalize">
                            {dep.target ?? "preview"} ·{" "}
                            {formatRelativeTime(dep.createdAt)}
                          </span>
                          {dep.url ? (
                            <a
                              href={dep.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-[36px] items-center gap-1 font-medium text-[var(--primary-soft-text)]"
                            >
                              <span>Open URL</span>
                              <ExternalLinkIcon className="h-3.5 w-3.5" />
                            </a>
                          ) : null}
                        </div>
                      </article>
                    ))}
                  </div>
                </>
              )}
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
