"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { DeploymentActivityChart } from "@/components/charts/deployment-activity-chart";
import {
  BranchIcon,
  ExternalLinkIcon,
  RefreshIcon,
  SearchIcon,
} from "@/components/icons";
import { useApp } from "@/components/providers/app-provider";
import {
  EmptyStateCard,
  ErrorStateCard,
  LoadingDashboardSkeleton,
  SignInRequiredPanel,
} from "@/components/ui/view-states";
import { formatDateTimeWithZone, formatRelativeTime } from "@/lib/format";
import type { GitHubCommitItem, GitHubOverviewData } from "@/lib/types";

function GitHubPageContent() {
  const searchParams = useSearchParams();
  const initialRepoParam = searchParams.get("repo");

  const { session, sessionLoading, timeRange, setTimeRange, refreshCounter } =
    useApp();

  const [github, setGithub] = useState<GitHubOverviewData | null>(null);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [languageFilter, setLanguageFilter] = useState("all");
  const [selectedRepoFullName, setSelectedRepoFullName] = useState<
    string | null
  >(initialRepoParam);

  const [repoCommits, setRepoCommits] = useState<GitHubCommitItem[]>([]);
  const [commitsLoading, setCommitsLoading] = useState(false);
  const [commitsError, setCommitsError] = useState<string | null>(null);

  const [showConnectForm, setShowConnectForm] = useState(false);
  const [ghUsername, setGhUsername] = useState("");
  const [ghToken, setGhToken] = useState("");
  const [connectError, setConnectError] = useState<string | null>(null);
  const [connectSaving, setConnectSaving] = useState(false);

  const loadGitHub = useCallback(async () => {
    if (!session.authenticated) {
      setGithub(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/github/overview?days=${timeRange}`, {
        cache: "no-store",
      });
      const payload = (await res.json()) as GitHubOverviewData & {
        syncedAt?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(payload.error || "Failed to load GitHub data.");
        return;
      }
      setGithub(payload);
      setSyncedAt(payload.syncedAt ?? new Date().toISOString());

      if (payload.repos.length > 0) {
        setSelectedRepoFullName((prev) =>
          prev && payload.repos.some((r) => r.fullName === prev)
            ? prev
            : payload.repos[0].fullName
        );
      }
    } catch {
      setError("Network error while loading GitHub overview.");
    } finally {
      setLoading(false);
    }
  }, [session.authenticated, timeRange]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadGitHub();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadGitHub, refreshCounter]);

  useEffect(() => {
    if (!session.authenticated || !selectedRepoFullName) return;
    const [owner, repo] = selectedRepoFullName.split("/");
    if (!owner || !repo) return;

    let cancelled = false;
    async function loadCommits() {
      setCommitsLoading(true);
      setCommitsError(null);
      try {
        const res = await fetch(
          `/api/github/repos/${encodeURIComponent(owner)}/${encodeURIComponent(
            repo
          )}/commits?limit=25`,
          { cache: "no-store" }
        );
        const payload = (await res.json()) as {
          commits?: GitHubCommitItem[];
          error?: string;
        };
        if (!res.ok) {
          if (!cancelled) {
            setCommitsError(payload.error || "Unable to load commits.");
          }
          return;
        }
        if (!cancelled) {
          setRepoCommits(payload.commits ?? []);
        }
      } catch {
        if (!cancelled) {
          setCommitsError("Network error loading commit log.");
        }
      } finally {
        if (!cancelled) setCommitsLoading(false);
      }
    }

    const timer = setTimeout(() => {
      void loadCommits();
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [session.authenticated, selectedRepoFullName]);

  async function handleConnectSubmit(e: React.FormEvent) {
    e.preventDefault();
    setConnectError(null);
    if (!ghUsername.trim() && !ghToken.trim()) {
      setConnectError("Enter a GitHub username or Personal Access Token.");
      return;
    }

    setConnectSaving(true);
    try {
      const res = await fetch("/api/github/overview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: ghUsername.trim() || null,
          token: ghToken.trim() || null,
        }),
      });
      const payload = (await res.json()) as GitHubOverviewData & {
        syncedAt?: string;
        error?: string;
      };
      if (!res.ok) {
        setConnectError(payload.error || "Could not verify GitHub credentials.");
        return;
      }
      setGithub(payload);
      setSyncedAt(payload.syncedAt ?? new Date().toISOString());
      if (payload.repos.length > 0) {
        setSelectedRepoFullName(payload.repos[0].fullName);
      }
      setGhToken("");
      setShowConnectForm(false);
    } catch {
      setConnectError("Network error verifying GitHub account.");
    } finally {
      setConnectSaving(false);
    }
  }

  const filteredRepos = useMemo(() => {
    const list = github?.repos ?? [];
    const q = searchQuery.trim().toLowerCase();
    return list.filter((r) => {
      if (q) {
        const hay = `${r.name} ${r.description ?? ""} ${
          r.language ?? ""
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (languageFilter !== "all") {
        if ((r.language || "Other") !== languageFilter) return false;
      }
      return true;
    });
  }, [github?.repos, searchQuery, languageFilter]);

  const totalCommitsInWindow = useMemo(() => {
    return (github?.dailyCommits ?? []).reduce((sum, p) => sum + p.commits, 0);
  }, [github?.dailyCommits]);

  if (sessionLoading) {
    return <LoadingDashboardSkeleton label="Checking session..." />;
  }

  if (!session.authenticated) {
    return <SignInRequiredPanel sectionTitle="GitHub & Git Progress" />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-[var(--foreground)] sm:text-[26px]">
            GitHub &amp; Git Progress
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Track active repositories, per-project git logs, and daily coding
            progress via GitHub REST API (2026-03-10).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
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
            onClick={() => setShowConnectForm((v) => !v)}
            className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
          >
            {showConnectForm ? "Close Connect" : "Configure GitHub"}
          </button>

          <button
            type="button"
            onClick={loadGitHub}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[10px] bg-[var(--primary-fill)] px-4 text-xs font-medium text-white hover:bg-[var(--primary-hover)] disabled:opacity-60"
          >
            <RefreshIcon className="h-4 w-4" />
            <span>{loading ? "Syncing..." : "Refresh"}</span>
          </button>
        </div>
      </div>

      {showConnectForm ? (
        <section
          aria-labelledby="connect-github-heading"
          className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5"
        >
          <h2
            id="connect-github-heading"
            className="text-base font-semibold text-[var(--foreground)]"
          >
            Connect GitHub Account or Token
          </h2>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Use a GitHub username for public repositories, or add a{" "}
            <a
              href="https://github.com/settings/tokens"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[var(--primary-soft-text)] hover:underline"
            >
              Personal Access Token
            </a>{" "}
            to include private repositories and increase the rate limit to 5,000
            requests/hour.
          </p>

          <form
            onSubmit={handleConnectSubmit}
            className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            <div>
              <label
                htmlFor="gh-username-input"
                className="block text-xs font-medium text-[var(--foreground)]"
              >
                GitHub Username
              </label>
              <input
                id="gh-username-input"
                type="text"
                value={ghUsername}
                onChange={(e) => setGhUsername(e.target.value)}
                placeholder="e.g. AhmadDev02"
                className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] px-3 text-sm text-[var(--foreground)]"
              />
            </div>

            <div>
              <label
                htmlFor="gh-token-input"
                className="block text-xs font-medium text-[var(--foreground)]"
              >
                GitHub Token (optional for public repos)
              </label>
              <input
                id="gh-token-input"
                type="password"
                autoComplete="off"
                value={ghToken}
                onChange={(e) => setGhToken(e.target.value)}
                placeholder="ghp_... or github_pat_..."
                className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] px-3 text-sm text-[var(--foreground)]"
              />
            </div>

            {connectError ? (
              <div
                role="alert"
                className="rounded-[10px] border border-[var(--danger)]/35 bg-[var(--danger-bg)] px-3 py-2 text-xs text-[var(--danger-text)] sm:col-span-2"
              >
                {connectError}
              </div>
            ) : null}

            <div className="flex justify-end gap-2 sm:col-span-2">
              <button
                type="button"
                onClick={() => setShowConnectForm(false)}
                className="min-h-[44px] rounded-[10px] border border-[var(--border)] px-4 text-xs font-medium text-[var(--foreground)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={connectSaving}
                className="min-h-[44px] rounded-[10px] bg-[var(--primary-fill)] px-5 text-xs font-medium text-white hover:bg-[var(--primary-hover)] disabled:opacity-60"
              >
                {connectSaving ? "Verifying..." : "Save & Load GitHub"}
              </button>
            </div>
          </form>
        </section>
      ) : null}

      {loading && !github ? (
        <LoadingDashboardSkeleton label="Loading GitHub repositories and commits..." />
      ) : error ? (
        <ErrorStateCard message={error} onRetry={loadGitHub} />
      ) : github && !github.configured ? (
        <EmptyStateCard
          title="GitHub is not connected yet"
          description="Set GITHUB_USERNAME or GITHUB_TOKEN in your environment variables, or click Configure GitHub above to load repositories and git commit progress."
          actionLabel="Configure GitHub"
          onAction={() => setShowConnectForm(true)}
        />
      ) : github?.error ? (
        <ErrorStateCard message={github.error} onRetry={loadGitHub} />
      ) : github ? (
        <>
          {/* GitHub KPI Cards */}
          <section className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 xl:grid-cols-4">
            <article className="rounded-[20px] bg-[var(--primary-fill)] p-5 text-white shadow-sm">
              <p className="text-xs font-medium text-white/85">
                Repositories Loaded
              </p>
              <p className="mt-2.5 text-[30px] font-semibold leading-none text-white tabular-nums">
                {github.repos.length}
              </p>
              <p className="mt-2.5 text-xs text-white/85">
                @{github.user?.login ?? "github"} (
                {github.authenticatedMode === "token"
                  ? "Public + Private"
                  : "Public only"}
                )
              </p>
            </article>

            <article className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5">
              <p className="text-xs font-medium text-[var(--muted)]">
                Commits Tracked ({timeRange}d)
              </p>
              <p className="mt-2.5 text-[30px] font-semibold leading-none text-[var(--foreground)] tabular-nums">
                {totalCommitsInWindow}
              </p>
              <p className="mt-2.5 text-xs text-[var(--muted)]">
                From push events &amp; active repos
              </p>
            </article>

            <article className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5">
              <p className="text-xs font-medium text-[var(--muted)]">
                Primary Language
              </p>
              <p className="mt-2.5 truncate text-[26px] font-semibold leading-none text-[var(--foreground)]">
                {github.languageBreakdown[0]?.language ?? "None"}
              </p>
              <p className="mt-2.5 text-xs text-[var(--muted)]">
                {github.languageBreakdown[0]
                  ? `${github.languageBreakdown[0].count} repositories`
                  : "No language data"}
              </p>
            </article>

            <article className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5">
              <p className="text-xs font-medium text-[var(--muted)]">
                Latest Push
              </p>
              <p className="mt-2.5 truncate text-base font-semibold text-[var(--foreground)]">
                {github.repos[0]?.name ?? "None"}
              </p>
              <p className="mt-2 text-xs text-[var(--muted)]">
                {github.repos[0]
                  ? formatRelativeTime(github.repos[0].pushedAt)
                  : "No activity"}
              </p>
            </article>
          </section>

          {/* Animated Coding Trend Chart */}
          <DeploymentActivityChart
            deployments={[]}
            githubDailyCommits={github.dailyCommits}
            days={timeRange}
            onChangeDays={setTimeRange}
          />

          {/* Repository List + Per-Project Git Log */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <section className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-[var(--foreground)]">
                  Your Repositories
                </h2>
                <span className="text-xs text-[var(--muted)]">
                  {filteredRepos.length} shown
                </span>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="relative">
                  <label htmlFor="gh-repo-search" className="sr-only">
                    Search repositories
                  </label>
                  <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
                  <input
                    id="gh-repo-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search repo..."
                    className="min-h-[42px] w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] pl-9 pr-3 text-xs text-[var(--foreground)]"
                  />
                </div>

                <div>
                  <label htmlFor="gh-lang-filter" className="sr-only">
                    Filter by language
                  </label>
                  <select
                    id="gh-lang-filter"
                    value={languageFilter}
                    onChange={(e) => setLanguageFilter(e.target.value)}
                    className="min-h-[42px] w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] px-3 text-xs text-[var(--foreground)]"
                  >
                    <option value="all">All languages</option>
                    {github.languageBreakdown.map((item) => (
                      <option key={item.language} value={item.language}>
                        {item.language} ({item.count})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {filteredRepos.length === 0 ? (
                <p className="mt-4 text-xs text-[var(--muted)]">
                  No repositories match your filter.
                </p>
              ) : (
                <ul className="mt-4 max-h-[520px] space-y-2 overflow-y-auto pr-1">
                  {filteredRepos.map((repo) => {
                    const active = selectedRepoFullName === repo.fullName;
                    return (
                      <li key={repo.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedRepoFullName(repo.fullName)}
                          className={`w-full rounded-[14px] border p-3.5 text-left transition-colors ${
                            active
                              ? "border-[var(--primary)] bg-[var(--primary-soft)]"
                              : "border-[var(--border)] bg-[var(--surface-muted)]/60 hover:bg-[var(--surface-muted)]"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="truncate text-sm font-semibold text-[var(--foreground)]">
                              {repo.name}
                            </p>
                            <span className="shrink-0 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--muted)]">
                              {repo.language ?? "Code"}
                            </span>
                          </div>
                          {repo.description ? (
                            <p className="mt-1 line-clamp-2 text-xs text-[var(--muted)]">
                              {repo.description}
                            </p>
                          ) : null}
                          <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-[var(--muted)]">
                            <span className="inline-flex items-center gap-1">
                              <BranchIcon className="h-3 w-3" />
                              {repo.defaultBranch}
                            </span>
                            <span>Pushed {formatRelativeTime(repo.pushedAt)}</span>
                            <span>{repo.private ? "Private" : "Public"}</span>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Git Commit Log Timeline for Selected Repo */}
            <section className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
                <div>
                  <h2 className="text-base font-semibold text-[var(--foreground)]">
                    Git Commit Log
                    {selectedRepoFullName ? `: ${selectedRepoFullName}` : ""}
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--muted)]">
                    Latest commits fetched via{" "}
                    <code className="font-mono-code">
                      GET /repos/{"{owner}"}/{"{repo}"}/commits
                    </code>
                  </p>
                </div>

                {selectedRepoFullName ? (
                  <a
                    href={`https://github.com/${selectedRepoFullName}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-[10px] border border-[var(--border)] px-3 text-xs font-medium text-[var(--primary-soft-text)] hover:bg-[var(--surface-muted)]"
                  >
                    <span>Open Repo</span>
                    <ExternalLinkIcon className="h-3.5 w-3.5" />
                  </a>
                ) : null}
              </div>

              {commitsLoading ? (
                <p className="mt-4 text-xs text-[var(--muted)]">
                  Loading git commits...
                </p>
              ) : commitsError ? (
                <div className="mt-4">
                  <ErrorStateCard message={commitsError} />
                </div>
              ) : repoCommits.length === 0 ? (
                <p className="mt-4 text-xs text-[var(--muted)]">
                  Select a repository on the left to inspect its git commit log.
                </p>
              ) : (
                <ul className="mt-4 max-h-[520px] divide-y divide-[var(--border)] overflow-y-auto pr-1">
                  {repoCommits.map((commit) => (
                    <li
                      key={commit.sha}
                      className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[var(--foreground)]">
                          {commit.message}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                          {commit.authorName} ·{" "}
                          <span title={formatDateTimeWithZone(commit.date)}>
                            {formatRelativeTime(commit.date)}
                          </span>
                        </p>
                      </div>
                      <a
                        href={commit.htmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono-code inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-[8px] border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 text-[11px] font-medium text-[var(--primary-soft-text)] hover:bg-[var(--primary-soft)]"
                      >
                        <span>{commit.shortSha}</span>
                        <ExternalLinkIcon className="h-3 w-3" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}

export default function GitHubPage() {
  return (
    <Suspense
      fallback={<LoadingDashboardSkeleton label="Loading GitHub page..." />}
    >
      <GitHubPageContent />
    </Suspense>
  );
}
