"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DeploymentActivityChart } from "@/components/charts/deployment-activity-chart";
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
    let unknownProjects = 0;

    for (const p of projects) {
      const cat = p.latestDeployment?.category;
      if (cat === "success") readyProjects += 1;
      else if (cat === "in_progress") buildingProjects += 1;
      else if (cat === "failed") errorProjects += 1;
      else unknownProjects += 1;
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

    return {
      totalProjects: projects.length,
      readyProjects,
      buildingProjects,
      errorProjects,
      unknownProjects,
      totalDeployments: deployments.length,
      readyDeployments,
      failedDeployments,
      githubReposCount: data?.github?.repos.length ?? 0,
      githubCommitsTotal,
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

  return (
    <div className="space-y-5">
      {/* Main Hero Heading */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[24px] font-semibold tracking-tight text-[var(--foreground)] sm:text-[30px]">
            My AhDev App Dashboard
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {accountLabel ? `Welcome back, ${accountLabel}. ` : ""}
            Monitor active Vercel apps, deployments, Blob storage, and GitHub
            coding progress.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {teams.length > 0 ? (
            <div className="sm:hidden">
              <label htmlFor="mobile-team-select" className="sr-only">
                Select Vercel scope
              </label>
              <select
                id="mobile-team-select"
                value={selectedTeamId}
                onChange={(e) => setSelectedTeamId(e.target.value)}
                className="min-h-[44px] rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--foreground)]"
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

          {data?.syncedAt ? (
            <span
              title={formatDateTimeWithZone(data.syncedAt)}
              className="text-xs text-[var(--muted)]"
            >
              Last updated {formatRelativeTime(data.syncedAt)}
            </span>
          ) : null}

          <button
            type="button"
            onClick={triggerRefresh}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)] disabled:opacity-60"
          >
            <RefreshIcon className="h-4 w-4" />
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
          {/* KPI Row: Hero Emerald Card + 3 Clean White Cards (Ref Image 1) */}
          <section
            aria-label="Key metrics"
            className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 xl:grid-cols-4"
          >
            <article className="rounded-[20px] bg-[var(--primary-fill)] p-5 text-white shadow-sm">
              <p className="text-xs font-medium text-white/85">
                Active Vercel Apps
              </p>
              <p className="mt-2.5 text-[30px] font-semibold leading-none tracking-tight text-white tabular-nums">
                {metrics.readyProjects}
              </p>
              <p className="mt-2.5 text-xs text-white/85">
                {metrics.readyProjects} Ready of {metrics.totalProjects} total
                projects
              </p>
            </article>

            <article className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5">
              <p className="text-xs font-medium text-[var(--muted)]">
                Recent Deployments ({timeRange}d)
              </p>
              <p className="mt-2.5 text-[30px] font-semibold leading-none tracking-tight text-[var(--foreground)] tabular-nums">
                {metrics.totalDeployments}
              </p>
              <p className="mt-2.5 text-xs text-[var(--muted)]">
                {metrics.readyDeployments} ready, {metrics.failedDeployments}{" "}
                failed
              </p>
            </article>

            <article className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5">
              <p className="text-xs font-medium text-[var(--muted)]">
                GitHub Coding Progress ({timeRange}d)
              </p>
              <p className="mt-2.5 text-[30px] font-semibold leading-none tracking-tight text-[var(--foreground)] tabular-nums">
                {github?.configured ? metrics.githubCommitsTotal : "Not linked"}
              </p>
              <p className="mt-2.5 text-xs text-[var(--muted)]">
                {github?.configured
                  ? `${metrics.githubReposCount} repositories · @${
                      github.user?.login ?? session.githubUsername ?? "github"
                    }`
                  : "Connect GitHub in the GitHub tab"}
              </p>
            </article>

            <article className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5">
              <p className="text-xs font-medium text-[var(--muted)]">
                Blob Storage Used
              </p>
              <p className="mt-2.5 text-[28px] font-semibold leading-none tracking-tight text-[var(--foreground)] tabular-nums">
                {!data.storage.configured
                  ? "Not configured"
                  : data.storage.totalBytes === null
                    ? "Not scanned"
                    : formatBytes(data.storage.totalBytes)}
              </p>
              <p className="mt-2.5 text-xs text-[var(--muted)]">
                {!data.storage.configured
                  ? "Connect a Blob Store in Storage"
                  : data.storage.totalFiles !== null
                    ? `${data.storage.totalStores} store, ${data.storage.totalFiles} blobs`
                    : `${data.storage.totalStores} store connected`}
              </p>
            </article>
          </section>

          {/* Main Grid matching Reference Image 1 */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Animated Trend Chart: Mobile 5th, Desktop Top-Left (2/3) */}
            <div className="order-5 lg:order-1 lg:col-span-8">
              <DeploymentActivityChart
                deployments={data.deployments}
                githubDailyCommits={github?.dailyCommits ?? []}
                days={timeRange}
                onChangeDays={setTimeRange}
              />
            </div>

            {/* Right Stack: Active GitHub Repos + Project Health */}
            <div className="order-1 flex flex-col gap-4 lg:order-2 lg:col-span-4">
              <section
                aria-labelledby="active-repos-title"
                className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2
                      id="active-repos-title"
                      className="text-base font-semibold text-[var(--foreground)]"
                    >
                      GitHub Active Projects
                    </h2>
                    <p className="mt-0.5 text-xs text-[var(--muted)]">
                      Recently pushed repositories
                    </p>
                  </div>
                  <Link
                    href="/github"
                    className="text-xs font-medium text-[var(--primary-soft-text)] hover:underline"
                  >
                    View Git logs
                  </Link>
                </div>

                {!github?.configured ? (
                  <div className="mt-4 rounded-[12px] border border-dashed border-[var(--border)] bg-[var(--surface-muted)] p-4">
                    <p className="text-xs font-medium text-[var(--foreground)]">
                      GitHub is not connected yet
                    </p>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      Link your GitHub username or token to see repo progress and
                      commit logs.
                    </p>
                    <Link
                      href="/github"
                      className="mt-3 inline-flex min-h-[40px] items-center rounded-[10px] bg-[var(--primary-fill)] px-3.5 text-xs font-medium text-white hover:bg-[var(--primary-hover)]"
                    >
                      Connect GitHub
                    </Link>
                  </div>
                ) : filteredRepos.length === 0 ? (
                  <p className="mt-4 text-xs text-[var(--muted)]">
                    No repositories returned for this account.
                  </p>
                ) : (
                  <ul className="mt-4 space-y-2.5">
                    {filteredRepos.slice(0, 4).map((repo) => (
                      <li key={repo.id}>
                        <Link
                          href={`/github?repo=${encodeURIComponent(repo.fullName)}`}
                          className="flex items-center justify-between gap-3 rounded-[14px] border border-[var(--border)] bg-[var(--surface-muted)]/65 px-3.5 py-2.5 transition-colors hover:border-[var(--primary)]/50 hover:bg-[var(--surface-muted)]"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-xs font-semibold text-[var(--primary-soft-text)]">
                              {repo.name.slice(0, 2).toUpperCase()}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-[var(--foreground)]">
                                {repo.name}
                              </p>
                              <p className="truncate text-[11px] text-[var(--muted)]">
                                {repo.language ?? "Code"} ·{" "}
                                {repo.private ? "Private" : "Public"}
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 text-[11px] font-medium text-[var(--primary-soft-text)]">
                            {formatRelativeTime(repo.pushedAt)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section
                aria-labelledby="project-health-title"
                className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2
                    id="project-health-title"
                    className="text-base font-semibold text-[var(--foreground)]"
                  >
                    Vercel Health
                  </h2>
                  <Link
                    href="/projects"
                    className="text-xs font-medium text-[var(--primary-soft-text)] hover:underline"
                  >
                    All projects
                  </Link>
                </div>

                <ul className="mt-3 space-y-2.5">
                  {[
                    {
                      label: "Ready",
                      count: metrics.readyProjects,
                      barColor: "bg-[var(--success)]",
                      badgeBg: "bg-[var(--success-bg)] text-[var(--success-text)]",
                    },
                    {
                      label: "Building",
                      count: metrics.buildingProjects,
                      barColor: "bg-[var(--warning)]",
                      badgeBg: "bg-[var(--warning-bg)] text-[var(--warning-text)]",
                    },
                    {
                      label: "Error",
                      count: metrics.errorProjects,
                      barColor: "bg-[var(--danger)]",
                      badgeBg: "bg-[var(--danger-bg)] text-[var(--danger-text)]",
                    },
                  ].map((row) => {
                    const pct =
                      metrics.totalProjects > 0
                        ? Math.round((row.count / metrics.totalProjects) * 100)
                        : 0;
                    return (
                      <li key={row.label} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-[var(--foreground)]">
                            {row.label}
                          </span>
                          <span
                            className={`rounded-md px-2 py-0.5 font-semibold tabular-nums ${row.badgeBg}`}
                          >
                            {row.count}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
                          <div
                            className={`h-full rounded-full ${row.barColor}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            </div>

            {/* Projects Overview: Mobile 3rd, Desktop Mid-Left (2/3) */}
            <section
              aria-labelledby="projects-overview-title"
              className="order-3 rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5 lg:order-3 lg:col-span-8"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2
                    id="projects-overview-title"
                    className="text-base font-semibold text-[var(--foreground)]"
                  >
                    Vercel Projects Overview
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--muted)]">
                    Active production domains and latest deployment state
                  </p>
                </div>
                <Link
                  href="/projects"
                  className="inline-flex min-h-[36px] items-center rounded-[10px] border border-[var(--border)] px-3 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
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
                          <span className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--muted)]">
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
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-[10px] border border-[var(--border)] px-2.5 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
                          >
                            <span>Visit</span>
                            <ExternalLinkIcon className="h-3.5 w-3.5" />
                          </a>
                        ) : null}
                        <a
                          href={project.vercelUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[36px] items-center rounded-[10px] border border-[var(--border)] px-2.5 text-xs font-medium text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
                        >
                          Vercel
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Recent Git Commit Logs + Storage Summary: Mobile 4th, Desktop Mid-Right (1/3) */}
            <section
              aria-labelledby="git-logs-summary-title"
              className="order-4 flex flex-col gap-4 lg:order-4 lg:col-span-4"
            >
              <div className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5">
                <div className="flex items-center justify-between gap-2">
                  <h2
                    id="git-logs-summary-title"
                    className="text-base font-semibold text-[var(--foreground)]"
                  >
                    Recent Git Commits
                  </h2>
                  <Link
                    href="/github"
                    className="text-xs font-medium text-[var(--primary-soft-text)] hover:underline"
                  >
                    Full log
                  </Link>
                </div>

                {!github?.configured || github.recentCommits.length === 0 ? (
                  <p className="mt-3 text-xs text-[var(--muted)]">
                    {github?.configured
                      ? "No recent commits found in top repositories."
                      : "Connect GitHub to stream commit logs here."}
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2.5 text-xs">
                    {github.recentCommits.slice(0, 5).map((commit) => (
                      <li
                        key={commit.sha}
                        className="border-b border-[var(--border)] pb-2.5 last:border-b-0 last:pb-0"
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
                            className="font-mono-code shrink-0 rounded bg-[var(--primary-soft)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--primary-soft-text)] hover:underline"
                          >
                            {commit.shortSha}
                          </a>
                        </div>
                        <p className="mt-1 truncate text-[var(--muted)]">
                          {commit.message}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                          {commit.authorName} · {formatRelativeTime(commit.date)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-[var(--foreground)]">
                      Blob Storage
                    </h2>
                    <p className="mt-0.5 text-xs text-[var(--muted)]">
                      Vercel Blob inventory (not billing GB-month)
                    </p>
                  </div>
                  <Link
                    href="/storage"
                    className="text-xs font-medium text-[var(--primary-soft-text)] hover:underline"
                  >
                    Manage
                  </Link>
                </div>

                {!data.storage.configured ? (
                  <div className="mt-3 rounded-[12px] border border-dashed border-[var(--border)] bg-[var(--surface-muted)] p-3.5 text-xs">
                    <p className="font-medium text-[var(--foreground)]">
                      No Blob Store connected yet
                    </p>
                    <Link
                      href="/storage"
                      className="mt-2.5 inline-flex min-h-[38px] items-center rounded-[10px] bg-[var(--primary-fill)] px-3 text-xs font-medium text-white hover:bg-[var(--primary-hover)]"
                    >
                      Configure Blob Store
                    </Link>
                  </div>
                ) : (
                  <dl className="mt-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between border-b border-[var(--border)] pb-1.5">
                      <dt className="text-[var(--muted)]">Inventory size</dt>
                      <dd className="font-semibold text-[var(--foreground)] tabular-nums">
                        {data.storage.totalBytes !== null
                          ? formatBytes(data.storage.totalBytes)
                          : "Not scanned"}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between border-b border-[var(--border)] pb-1.5">
                      <dt className="text-[var(--muted)]">Connected stores</dt>
                      <dd className="font-semibold text-[var(--foreground)] tabular-nums">
                        {data.storage.totalStores}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-[var(--muted)]">Blobs scanned</dt>
                      <dd className="font-semibold text-[var(--foreground)] tabular-nums">
                        {data.storage.totalFiles ?? "Pending scan"}
                      </dd>
                    </div>
                  </dl>
                )}
              </div>
            </section>

            {/* Recent Deployments: Mobile 2nd, Desktop Bottom Full Width */}
            <section
              aria-labelledby="recent-deployments-title"
              className="order-2 rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5 lg:order-5 lg:col-span-12"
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
                  className="inline-flex min-h-[36px] items-center rounded-[10px] border border-[var(--border)] px-3 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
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
                        {data.deployments.slice(0, 10).map((dep) => (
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
                    {data.deployments.slice(0, 8).map((dep) => (
                      <article
                        key={dep.id}
                        className="rounded-[14px] border border-[var(--border)] bg-[var(--surface-muted)]/60 p-3.5"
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
