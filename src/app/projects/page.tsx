"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BranchIcon,
  ExternalLinkIcon,
  GlobeIcon,
  RefreshIcon,
  SearchIcon,
} from "@/components/icons";
import { useApp } from "@/components/providers/app-provider";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  EmptyStateCard,
  ErrorStateCard,
  LoadingDashboardSkeleton,
  SignInRequiredPanel,
} from "@/components/ui/view-states";
import {
  formatDateTimeWithZone,
  formatFrameworkName,
  formatRelativeTime,
} from "@/lib/format";
import type { ProjectSummary, VercelTeam } from "@/lib/types";

export default function ProjectsPage() {
  const {
    session,
    sessionLoading,
    selectedTeamId,
    globalSearch,
    setGlobalSearch,
    refreshCounter,
    triggerRefresh,
    updateTeams,
  } = useApp();

  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [debouncedSearch, setDebouncedSearch] = useState(globalSearch);
  const [frameworkFilter, setFrameworkFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState<
    "updated" | "deployment" | "name"
  >("updated");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(globalSearch);
    }, 250);
    return () => clearTimeout(timer);
  }, [globalSearch]);

  const loadProjects = useCallback(async () => {
    if (!session.authenticated) {
      setProjects([]);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ teamId: selectedTeamId });
      const res = await fetch(`/api/vercel/projects?${params.toString()}`, {
        cache: "no-store",
      });
      const payload = (await res.json()) as {
        projects?: ProjectSummary[];
        teams?: VercelTeam[];
        syncedAt?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(payload.error || "Failed to load projects.");
        return;
      }
      setProjects(payload.projects ?? []);
      if (payload.teams) updateTeams(payload.teams);
      setSyncedAt(payload.syncedAt ?? new Date().toISOString());
    } catch {
      setError("Network error while loading projects.");
    } finally {
      setLoading(false);
    }
  }, [session.authenticated, selectedTeamId, updateTeams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadProjects();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadProjects, refreshCounter]);

  const frameworks = useMemo(() => {
    const set = new Set<string>();
    for (const p of projects) {
      set.add(p.framework || "other");
    }
    return Array.from(set).sort();
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    const list = projects.filter((p) => {
      if (q) {
        const hay = `${p.name} ${p.productionDomain ?? ""} ${
          p.framework ?? ""
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (frameworkFilter !== "all") {
        const fw = p.framework || "other";
        if (fw !== frameworkFilter) return false;
      }
      if (statusFilter !== "all") {
        const cat = p.latestDeployment?.category ?? "other";
        if (cat !== statusFilter) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "name") {
        return a.name.localeCompare(b.name);
      }
      if (sortBy === "deployment") {
        return (
          (b.latestDeployment?.createdAt ?? 0) -
          (a.latestDeployment?.createdAt ?? 0)
        );
      }
      return b.updatedAt - a.updatedAt;
    });
  }, [projects, debouncedSearch, frameworkFilter, statusFilter, sortBy]);

  if (sessionLoading) {
    return <LoadingDashboardSkeleton label="Checking session..." />;
  }

  if (!session.authenticated) {
    return <SignInRequiredPanel sectionTitle="Projects" />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-[var(--foreground)] sm:text-[26px]">
            Projects
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Active Vercel applications, production domains, and latest build
            status.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {syncedAt ? (
            <span
              title={formatDateTimeWithZone(syncedAt)}
              className="text-xs text-[var(--muted)]"
            >
              Last updated {formatRelativeTime(syncedAt)}
            </span>
          ) : null}
          <button
            type="button"
            onClick={triggerRefresh}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--surface-muted)] disabled:opacity-60"
          >
            <RefreshIcon className="h-4 w-4" />
            <span>{loading ? "Refreshing..." : "Refresh"}</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <section
        aria-label="Project filters"
        className="rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-4"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-4">
            <label htmlFor="projects-search" className="sr-only">
              Search projects
            </label>
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
            <input
              id="projects-search"
              type="search"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Search name, domain, or framework..."
              className="min-h-[44px] w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] pl-9 pr-3 text-sm text-[var(--foreground)] placeholder:text-[var(--muted)]"
            />
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="projects-framework-filter" className="sr-only">
              Filter by framework
            </label>
            <select
              id="projects-framework-filter"
              value={frameworkFilter}
              onChange={(e) => setFrameworkFilter(e.target.value)}
              className="min-h-[44px] w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] px-3 text-sm text-[var(--foreground)]"
            >
              <option value="all">All frameworks</option>
              {frameworks.map((fw) => (
                <option key={fw} value={fw}>
                  {formatFrameworkName(fw === "other" ? null : fw)}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="projects-status-filter" className="sr-only">
              Filter by status
            </label>
            <select
              id="projects-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="min-h-[44px] w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] px-3 text-sm text-[var(--foreground)]"
            >
              <option value="all">All statuses</option>
              <option value="success">Ready</option>
              <option value="in_progress">In progress</option>
              <option value="failed">Error</option>
              <option value="canceled">Canceled</option>
            </select>
          </div>

          <div className="flex items-center gap-2 lg:col-span-3">
            <label htmlFor="projects-sort" className="sr-only">
              Sort projects
            </label>
            <select
              id="projects-sort"
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "updated" | "deployment" | "name")
              }
              className="min-h-[44px] flex-1 rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] px-3 text-sm text-[var(--foreground)]"
            >
              <option value="updated">Sort: Latest update</option>
              <option value="deployment">Sort: Latest deployment</option>
              <option value="name">Sort: Name (A-Z)</option>
            </select>

            <div
              role="group"
              aria-label="Layout view mode"
              className="hidden rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] p-1 sm:inline-flex"
            >
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                aria-pressed={viewMode === "grid"}
                className={`min-h-[34px] rounded-[7px] px-2.5 text-xs font-medium ${
                  viewMode === "grid"
                    ? "bg-[var(--surface)] text-[var(--foreground)] shadow-xs"
                    : "text-[var(--muted)]"
                }`}
              >
                Grid
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                aria-pressed={viewMode === "list"}
                className={`min-h-[34px] rounded-[7px] px-2.5 text-xs font-medium ${
                  viewMode === "list"
                    ? "bg-[var(--surface)] text-[var(--foreground)] shadow-xs"
                    : "text-[var(--muted)]"
                }`}
              >
                List
              </button>
            </div>
          </div>
        </div>
      </section>

      {loading && projects.length === 0 ? (
        <LoadingDashboardSkeleton label="Loading projects..." />
      ) : error && projects.length === 0 ? (
        <ErrorStateCard message={error} onRetry={loadProjects} />
      ) : filteredProjects.length === 0 ? (
        <EmptyStateCard
          title="No matching projects"
          description="No projects matched your active filters in this account or team scope."
          actionLabel={
            debouncedSearch ||
            frameworkFilter !== "all" ||
            statusFilter !== "all"
              ? "Reset filters"
              : undefined
          }
          onAction={() => {
            setGlobalSearch("");
            setFrameworkFilter("all");
            setStatusFilter("all");
          }}
        />
      ) : (
        <div
          className={
            viewMode === "grid"
              ? "grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
              : "space-y-3"
          }
        >
          {filteredProjects.map((project) => (
            <article
              key={project.id}
              className="flex flex-col justify-between rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-5 transition-colors hover:border-[var(--primary)]/40"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/projects/${encodeURIComponent(project.id)}`}
                      className="block truncate text-base font-semibold text-[var(--foreground)] hover:text-[var(--primary)]"
                    >
                      {project.name}
                    </Link>
                    <p className="mt-0.5 text-xs text-[var(--muted)]">
                      {formatFrameworkName(project.framework)}
                      {project.repo?.org && project.repo?.repo
                        ? ` · ${project.repo.org}/${project.repo.repo}`
                        : ""}
                    </p>
                  </div>
                  <StatusBadge state={project.latestDeployment?.state} />
                </div>

                <div className="mt-4 space-y-2 text-xs text-[var(--muted)]">
                  <div className="flex items-center gap-2">
                    <GlobeIcon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate text-[var(--foreground)]">
                      {project.productionDomain ?? "No production domain"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <BranchIcon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">
                      Branch: {project.productionBranch ?? "Unavailable"}
                    </span>
                  </div>
                  <p title={formatDateTimeWithZone(project.latestDeployment?.createdAt)}>
                    Latest deploy:{" "}
                    {project.latestDeployment
                      ? formatRelativeTime(project.latestDeployment.createdAt)
                      : "None"}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3.5">
                <Link
                  href={`/projects/${encodeURIComponent(project.id)}`}
                  className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-[10px] bg-[var(--primary-soft)] px-3 text-xs font-semibold text-[var(--primary-soft-text)] hover:bg-[var(--primary)] hover:text-white dark:hover:text-[#090D16]"
                >
                  Inspect Project
                </Link>

                {project.productionDomain ? (
                  <a
                    href={`https://${project.productionDomain}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] border border-[var(--border)] px-3 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
                  >
                    <span>Live</span>
                    <ExternalLinkIcon className="h-3.5 w-3.5" />
                  </a>
                ) : null}

                <a
                  href={project.vercelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] items-center rounded-[10px] border border-[var(--border)] px-3 text-xs font-medium text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
                >
                  Vercel
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
