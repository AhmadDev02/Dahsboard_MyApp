"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CloseIcon, ExternalLinkIcon, RefreshIcon } from "@/components/icons";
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
  formatDuration,
  formatRelativeTime,
} from "@/lib/format";
import type {
  DeploymentDetail,
  DeploymentSummary,
  ProjectSummary,
} from "@/lib/types";

export default function DeploymentsPage() {
  const { session, sessionLoading, selectedTeamId, refreshCounter, triggerRefresh } =
    useApp();

  const [deployments, setDeployments] = useState<DeploymentSummary[]>([]);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [projectIdFilter, setProjectIdFilter] = useState("all");
  const [targetFilter, setTargetFilter] = useState("all");
  const [stateFilter, setStateFilter] = useState("all");
  const [daysFilter, setDaysFilter] = useState<"all" | "7" | "30">("30");

  const [selectedDepId, setSelectedDepId] = useState<string | null>(null);
  const [detail, setDetail] = useState<DeploymentDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadDeployments = useCallback(async () => {
    if (!session.authenticated) {
      setDeployments([]);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ teamId: selectedTeamId, limit: "80" });
      if (projectIdFilter !== "all") qs.set("projectId", projectIdFilter);
      if (targetFilter !== "all") qs.set("target", targetFilter);
      if (stateFilter !== "all") qs.set("state", stateFilter);
      if (daysFilter !== "all") {
        const since =
          Date.now() - Number.parseInt(daysFilter, 10) * 24 * 60 * 60 * 1000;
        qs.set("since", String(since));
      }

      const [depRes, projRes] = await Promise.all([
        fetch(`/api/vercel/deployments?${qs.toString()}`, {
          cache: "no-store",
        }),
        projects.length === 0
          ? fetch(
              `/api/vercel/projects?teamId=${encodeURIComponent(selectedTeamId)}`,
              { cache: "no-store" }
            )
          : Promise.resolve(null),
      ]);

      const depPayload = (await depRes.json()) as {
        deployments?: DeploymentSummary[];
        syncedAt?: string;
        error?: string;
      };

      if (!depRes.ok) {
        setError(depPayload.error || "Failed to fetch deployments.");
        return;
      }

      setDeployments(depPayload.deployments ?? []);
      setSyncedAt(depPayload.syncedAt ?? new Date().toISOString());

      if (projRes && projRes.ok) {
        const projPayload = (await projRes.json()) as {
          projects?: ProjectSummary[];
        };
        setProjects(projPayload.projects ?? []);
      }
    } catch {
      setError("Network error while fetching deployments.");
    } finally {
      setLoading(false);
    }
  }, [
    session.authenticated,
    selectedTeamId,
    projectIdFilter,
    targetFilter,
    stateFilter,
    daysFilter,
    projects.length,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadDeployments();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadDeployments, refreshCounter]);

  useEffect(() => {
    if (!selectedDepId) {
      return;
    }

    let cancelled = false;
    async function loadOne() {
      setDetailLoading(true);
      try {
        const qs = new URLSearchParams({ teamId: selectedTeamId });
        const res = await fetch(
          `/api/vercel/deployments/${encodeURIComponent(
            selectedDepId!
          )}?${qs.toString()}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const payload = (await res.json()) as { deployment?: DeploymentDetail };
        if (!cancelled && payload.deployment) {
          setDetail(payload.deployment);
        }
      } finally {
        if (!cancelled) setDetailLoading(false);
      }
    }
    const timer = setTimeout(() => {
      void loadOne();
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [selectedDepId, selectedTeamId]);

  useEffect(() => {
    if (!selectedDepId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedDepId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedDepId]);

  const counts = useMemo(() => {
    return {
      total: deployments.length,
      ready: deployments.filter((d) => d.category === "success").length,
      failed: deployments.filter((d) => d.category === "failed").length,
    };
  }, [deployments]);

  if (sessionLoading) {
    return <LoadingDashboardSkeleton label="Checking session..." />;
  }

  if (!session.authenticated) {
    return <SignInRequiredPanel sectionTitle="Deployments" />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-[var(--foreground)] sm:text-[26px]">
            Deployments
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Cross-project build activity ({counts.total} loaded: {counts.ready}{" "}
            ready, {counts.failed} failed).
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
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
          >
            <RefreshIcon className="h-4 w-4" />
            <span>{loading ? "Syncing..." : "Refresh"}</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <section
        aria-label="Deployment filters"
        className="rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-4"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="dep-project-filter"
              className="mb-1 block text-[11px] font-medium text-[var(--muted)]"
            >
              Project
            </label>
            <select
              id="dep-project-filter"
              value={projectIdFilter}
              onChange={(e) => setProjectIdFilter(e.target.value)}
              className="min-h-[44px] w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] px-3 text-sm text-[var(--foreground)]"
            >
              <option value="all">All projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="dep-target-filter"
              className="mb-1 block text-[11px] font-medium text-[var(--muted)]"
            >
              Environment
            </label>
            <select
              id="dep-target-filter"
              value={targetFilter}
              onChange={(e) => setTargetFilter(e.target.value)}
              className="min-h-[44px] w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] px-3 text-sm text-[var(--foreground)]"
            >
              <option value="all">All environments</option>
              <option value="production">Production</option>
              <option value="preview">Preview</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="dep-state-filter"
              className="mb-1 block text-[11px] font-medium text-[var(--muted)]"
            >
              State
            </label>
            <select
              id="dep-state-filter"
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              className="min-h-[44px] w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] px-3 text-sm text-[var(--foreground)]"
            >
              <option value="all">All states</option>
              <option value="READY">READY</option>
              <option value="BUILDING">BUILDING</option>
              <option value="QUEUED">QUEUED</option>
              <option value="ERROR">ERROR</option>
              <option value="CANCELED">CANCELED</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="dep-range-filter"
              className="mb-1 block text-[11px] font-medium text-[var(--muted)]"
            >
              Date Range
            </label>
            <select
              id="dep-range-filter"
              value={daysFilter}
              onChange={(e) =>
                setDaysFilter(e.target.value as "all" | "7" | "30")
              }
              className="min-h-[44px] w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] px-3 text-sm text-[var(--foreground)]"
            >
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="all">All recent</option>
            </select>
          </div>
        </div>
      </section>

      {loading && deployments.length === 0 ? (
        <LoadingDashboardSkeleton label="Loading deployments..." />
      ) : error && deployments.length === 0 ? (
        <ErrorStateCard message={error} onRetry={loadDeployments} />
      ) : deployments.length === 0 ? (
        <EmptyStateCard
          title="No deployments found"
          description="No deployments matched your active filters for this scope."
          actionLabel="Clear filters"
          onAction={() => {
            setProjectIdFilter("all");
            setTargetFilter("all");
            setStateFilter("all");
            setDaysFilter("30");
          }}
        />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-5 md:block">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                  <th className="py-2.5 pr-4 font-medium">Project</th>
                  <th className="py-2.5 pr-4 font-medium">State</th>
                  <th className="py-2.5 pr-4 font-medium">Environment</th>
                  <th className="py-2.5 pr-4 font-medium">Branch / Commit</th>
                  <th className="py-2.5 pr-4 font-medium">Creator</th>
                  <th className="py-2.5 pr-4 font-medium">Created</th>
                  <th className="py-2.5 pr-4 font-medium">Duration</th>
                  <th className="py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {deployments.map((dep) => (
                  <tr
                    key={dep.id}
                    className="hover:bg-[var(--surface-muted)]/60"
                  >
                    <td className="py-3 pr-4 font-semibold text-[var(--foreground)]">
                      {dep.name}
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge state={dep.state} showRaw />
                    </td>
                    <td className="py-3 pr-4 capitalize text-[var(--muted)]">
                      {dep.target ?? "preview"}
                    </td>
                    <td className="max-w-[260px] py-3 pr-4">
                      <p className="truncate text-[var(--foreground)]">
                        {dep.commitMessage || "Manual or CLI deploy"}
                      </p>
                      <p className="mt-0.5 truncate font-mono-code text-[11px] text-[var(--muted)]">
                        {dep.branch ?? "no-branch"}
                        {dep.commitSha ? ` · ${dep.commitSha}` : ""}
                      </p>
                    </td>
                    <td className="py-3 pr-4 text-[var(--muted)]">
                      {dep.creator ?? "Unknown"}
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
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedDepId(dep.id)}
                          className="min-h-[34px] rounded-[8px] border border-[var(--border)] px-2.5 font-medium text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
                        >
                          Logs
                        </button>
                        {dep.url ? (
                          <a
                            href={dep.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open ${dep.name} deployment URL`}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-[8px] border border-[var(--border)] px-2.5 font-medium text-[var(--primary-soft-text)] hover:bg-[var(--primary-soft)]"
                          >
                            <span>URL</span>
                            <ExternalLinkIcon className="h-3.5 w-3.5" />
                          </a>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {deployments.map((dep) => (
              <article
                key={dep.id}
                className="rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-4"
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
                  <StatusBadge state={dep.state} showRaw />
                </div>

                <p className="mt-2 font-mono-code text-[11px] text-[var(--muted)]">
                  {dep.branch ?? "no-branch"}
                  {dep.commitSha ? ` · ${dep.commitSha}` : ""}
                </p>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3 text-xs text-[var(--muted)]">
                  <span className="capitalize">
                    {dep.target ?? "preview"} · {formatRelativeTime(dep.createdAt)}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedDepId(dep.id)}
                      className="min-h-[40px] rounded-[10px] border border-[var(--border)] px-3 font-medium text-[var(--foreground)]"
                    >
                      Logs
                    </button>
                    {dep.url ? (
                      <a
                        href={dep.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[40px] items-center gap-1 rounded-[10px] bg-[var(--primary-soft)] px-3 font-medium text-[var(--primary-soft-text)]"
                      >
                        <span>Open</span>
                        <ExternalLinkIcon className="h-3.5 w-3.5" />
                      </a>
                    ) : null}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {/* Deployment Detail Modal */}
      {selectedDepId ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#090D16]/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="deployment-detail-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedDepId(null);
          }}
        >
          <div className="panel-elevated flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--surface)]">
            <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
              <div>
                <h2
                  id="deployment-detail-title"
                  className="text-base font-semibold text-[var(--foreground)]"
                >
                  Deployment Details
                </h2>
                <p className="font-mono-code text-xs text-[var(--muted)]">
                  {selectedDepId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDepId(null)}
                aria-label="Close deployment detail"
                className="flex h-11 w-11 items-center justify-center rounded-[10px] text-[var(--muted)] hover:bg-[var(--surface-muted)]"
              >
                <CloseIcon className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 text-xs">
              {detailLoading || !detail || detail.id !== selectedDepId ? (
                <p className="text-[var(--muted)]">
                  Loading deployment metadata and build events...
                </p>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge state={detail.state} showRaw />
                    <span className="rounded-md border border-[var(--border)] px-2 py-0.5 capitalize text-[var(--muted)]">
                      {detail.target ?? "preview"}
                    </span>
                    {detail.regions.map((r) => (
                      <span
                        key={r}
                        className="rounded-md bg-[var(--surface-muted)] px-2 py-0.5 font-mono-code text-[var(--muted)]"
                      >
                        {r}
                      </span>
                    ))}
                  </div>

                  {detail.buildError ? (
                    <div className="rounded-[10px] border border-[var(--danger)]/35 bg-[var(--danger-bg)] p-3 text-[var(--danger-text)]">
                      {detail.buildError}
                    </div>
                  ) : null}

                  <div>
                    <h3 className="font-semibold text-[var(--foreground)]">
                      Recent Build Events
                    </h3>
                    {detail.events.length === 0 ? (
                      <p className="mt-2 text-[var(--muted)]">
                        No build events returned for this deployment.
                      </p>
                    ) : (
                      <div className="mt-2 max-h-64 overflow-y-auto rounded-[12px] border border-[var(--border)] bg-[#090D16] p-3 font-mono-code text-[11px] leading-relaxed text-[#E5EAF2]">
                        {detail.events.map((ev) => (
                          <div key={ev.id} className="whitespace-pre-wrap">
                            {ev.text}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
