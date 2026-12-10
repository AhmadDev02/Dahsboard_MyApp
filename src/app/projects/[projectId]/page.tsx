"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ExternalLinkIcon, RefreshIcon } from "@/components/icons";
import { useApp } from "@/components/providers/app-provider";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  ErrorStateCard,
  LoadingDashboardSkeleton,
  SignInRequiredPanel,
} from "@/components/ui/view-states";
import {
  formatDateTimeWithZone,
  formatDuration,
  formatFrameworkName,
  formatRelativeTime,
} from "@/lib/format";
import type { ProjectDetail } from "@/lib/types";

export default function ProjectDetailPage() {
  const params = useParams<{ projectId: string }>();
  const projectId = params.projectId;
  const { session, sessionLoading, selectedTeamId, refreshCounter } = useApp();

  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!session.authenticated || !projectId) return;
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ teamId: selectedTeamId });
      const res = await fetch(
        `/api/vercel/projects/${encodeURIComponent(projectId)}?${qs.toString()}`,
        { cache: "no-store" }
      );
      const payload = (await res.json()) as {
        project?: ProjectDetail;
        error?: string;
      };
      if (!res.ok || !payload.project) {
        setError(payload.error || "Failed to load project detail.");
        return;
      }
      setProject(payload.project);
    } catch {
      setError("Network error while loading project detail.");
    } finally {
      setLoading(false);
    }
  }, [session.authenticated, projectId, selectedTeamId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadDetail();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadDetail, refreshCounter]);

  if (sessionLoading) {
    return <LoadingDashboardSkeleton label="Checking session..." />;
  }

  if (!session.authenticated) {
    return <SignInRequiredPanel sectionTitle="Project Detail" />;
  }

  if (loading && !project) {
    return <LoadingDashboardSkeleton label="Loading project details..." />;
  }

  if (error && !project) {
    return <ErrorStateCard message={error} onRetry={loadDetail} />;
  }

  if (!project) {
    return null;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/projects"
            className="text-xs font-medium text-[var(--primary-soft-text)] hover:underline"
          >
            Back to Projects
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="text-[22px] font-semibold tracking-tight text-[var(--foreground)] sm:text-[26px]">
              {project.name}
            </h1>
            <StatusBadge state={project.latestDeployment?.state} />
          </div>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Project ID:{" "}
            <code className="font-mono-code text-[var(--foreground)]">
              {project.id}
            </code>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadDetail}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
          >
            <RefreshIcon className="h-4 w-4" />
            <span>{loading ? "Syncing..." : "Refresh"}</span>
          </button>

          {project.productionDomain ? (
            <a
              href={`https://${project.productionDomain}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] bg-[var(--primary)] px-4 text-xs font-medium text-white hover:bg-[var(--primary-hover)] dark:text-[#090D16]"
            >
              <span>Open Production</span>
              <ExternalLinkIcon className="h-3.5 w-3.5" />
            </a>
          ) : null}

          <a
            href={project.vercelUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
          >
            <span>Open in Vercel</span>
            <ExternalLinkIcon className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Overview & Build Configuration */}
        <section className="rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-6">
          <h2 className="text-base font-semibold text-[var(--foreground)]">
            Configuration Overview
          </h2>
          <dl className="mt-4 space-y-2.5 text-xs">
            {[
              {
                label: "Framework",
                value: formatFrameworkName(project.framework),
              },
              {
                label: "Node.js Version",
                value: project.nodeVersion ?? "Default",
              },
              {
                label: "Root Directory",
                value: project.rootDirectory || "./",
              },
              {
                label: "Build Command",
                value: project.buildCommand || "Framework default",
              },
              {
                label: "Output Directory",
                value: project.outputDirectory || "Framework default",
              },
              {
                label: "Install Command",
                value: project.installCommand || "Framework default",
              },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between gap-4 border-b border-[var(--border)] pb-2 last:border-b-0 last:pb-0"
              >
                <dt className="text-[var(--muted)]">{item.label}</dt>
                <dd className="font-mono-code text-right font-medium text-[var(--foreground)]">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Domains & Metadata */}
        <section className="rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-6">
          <h2 className="text-base font-semibold text-[var(--foreground)]">
            Domains &amp; Metadata
          </h2>

          {project.domains.length === 0 ? (
            <p className="mt-3 text-xs text-[var(--muted)]">
              No custom domains returned for this project.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {project.domains.map((dom) => (
                <li
                  key={dom.name}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
                >
                  <a
                    href={`https://${dom.name}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-[var(--foreground)] hover:text-[var(--primary)]"
                  >
                    {dom.name}
                  </a>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                      dom.verified
                        ? "bg-[var(--success-bg)] text-[var(--success-text)]"
                        : "bg-[var(--warning-bg)] text-[var(--warning-text)]"
                    }`}
                  >
                    {dom.verified ? "Verified" : "Unverified"}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-5 border-t border-[var(--border)] pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
              Environments &amp; Timestamps
            </h3>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {project.environments.map((env) => (
                <span
                  key={env}
                  className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-medium text-[var(--foreground)]"
                >
                  {env}
                </span>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-[var(--muted)]">
              Environment variable secret values are intentionally hidden for
              security.
            </p>
            <dl className="mt-3 space-y-1.5 text-xs text-[var(--muted)]">
              <div className="flex justify-between">
                <dt>Created</dt>
                <dd>{formatDateTimeWithZone(project.createdAt)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Last Updated</dt>
                <dd>{formatDateTimeWithZone(project.updatedAt)}</dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Project Deployments */}
        <section className="rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-12">
          <h2 className="text-base font-semibold text-[var(--foreground)]">
            Recent Deployments for {project.name}
          </h2>
          {project.recentDeployments.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--muted)]">
              No deployments returned for this project.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[var(--border)]">
              {project.recentDeployments.map((dep) => (
                <div
                  key={dep.id}
                  className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge state={dep.state} showRaw />
                      <span className="rounded-md border border-[var(--border)] px-2 py-0.5 text-[11px] capitalize text-[var(--muted)]">
                        {dep.target ?? "preview"}
                      </span>
                      <span className="truncate text-xs font-medium text-[var(--foreground)]">
                        {dep.commitMessage || "Manual or CLI deployment"}
                      </span>
                    </div>
                    <p className="mt-1 font-mono-code text-[11px] text-[var(--muted)]">
                      {dep.branch ?? "no-branch"}
                      {dep.commitSha ? ` · ${dep.commitSha}` : ""} ·{" "}
                      {formatRelativeTime(dep.createdAt)}
                      {dep.durationMs !== null
                        ? ` · ${formatDuration(dep.durationMs)}`
                        : ""}
                    </p>
                  </div>
                  {dep.url ? (
                    <a
                      href={dep.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-[var(--primary-soft-text)] hover:underline"
                    >
                      <span>Open URL</span>
                      <ExternalLinkIcon className="h-3.5 w-3.5" />
                    </a>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
