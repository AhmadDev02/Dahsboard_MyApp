import type {
  GitHubCommitItem,
  GitHubDailyCommitPoint,
  GitHubOverviewData,
  GitHubRepoSummary,
  GitHubUserSummary,
} from "../types";
import { GitHubApiError, githubFetch } from "./client";

interface RawGitHubUser {
  login: string;
  name?: string | null;
  avatar_url?: string | null;
  html_url?: string;
  public_repos?: number;
  total_private_repos?: number | null;
}

interface RawGitHubRepo {
  id: number;
  name: string;
  full_name: string;
  owner?: { login?: string };
  private?: boolean;
  html_url: string;
  description?: string | null;
  language?: string | null;
  default_branch?: string;
  stargazers_count?: number;
  open_issues_count?: number;
  pushed_at?: string | null;
  updated_at?: string | null;
}

interface RawGitHubCommit {
  sha: string;
  html_url?: string;
  commit?: {
    message?: string;
    author?: {
      name?: string;
      date?: string;
    };
  };
  author?: {
    login?: string;
    avatar_url?: string | null;
  } | null;
}

interface RawGitHubEvent {
  id: string;
  type: string;
  created_at: string;
  repo?: { name?: string };
  payload?: {
    size?: number;
    commits?: Array<{
      sha?: string;
      message?: string;
      author?: { name?: string };
    }>;
  };
}

function normalizeUser(raw: RawGitHubUser): GitHubUserSummary {
  return {
    login: raw.login,
    name: raw.name ?? null,
    avatarUrl: raw.avatar_url ?? null,
    htmlUrl: raw.html_url ?? `https://github.com/${raw.login}`,
    publicRepos: raw.public_repos ?? 0,
    totalPrivateRepos:
      typeof raw.total_private_repos === "number"
        ? raw.total_private_repos
        : null,
  };
}

function normalizeRepo(raw: RawGitHubRepo): GitHubRepoSummary {
  return {
    id: raw.id,
    name: raw.name,
    fullName: raw.full_name,
    owner: raw.owner?.login ?? raw.full_name.split("/")[0] ?? "",
    private: Boolean(raw.private),
    htmlUrl: raw.html_url,
    description: raw.description ?? null,
    language: raw.language ?? null,
    defaultBranch: raw.default_branch ?? "main",
    stargazersCount: raw.stargazers_count ?? 0,
    openIssuesCount: raw.open_issues_count ?? 0,
    pushedAt: raw.pushed_at ?? raw.updated_at ?? new Date(0).toISOString(),
    updatedAt: raw.updated_at ?? raw.pushed_at ?? new Date(0).toISOString(),
  };
}

export async function fetchGitHubRepoCommits(
  owner: string,
  repo: string,
  token?: string | null,
  limit = 20
): Promise<GitHubCommitItem[]> {
  const safeOwner = encodeURIComponent(owner);
  const safeRepo = encodeURIComponent(repo);
  const raw = await githubFetch<RawGitHubCommit[]>(
    `/repos/${safeOwner}/${safeRepo}/commits`,
    {
      token,
      params: { per_page: Math.min(limit, 50) },
    }
  );

  return raw.map((c) => {
    const fullMessage = c.commit?.message ?? "No commit message";
    const firstLine = fullMessage.split("\n")[0] ?? fullMessage;
    return {
      sha: c.sha,
      shortSha: c.sha.slice(0, 7),
      message: firstLine,
      authorName:
        c.author?.login ?? c.commit?.author?.name ?? "Unknown author",
      authorAvatar: c.author?.avatar_url ?? null,
      date: c.commit?.author?.date ?? new Date().toISOString(),
      htmlUrl:
        c.html_url ?? `https://github.com/${owner}/${repo}/commit/${c.sha}`,
      repoFullName: `${owner}/${repo}`,
    };
  });
}

export async function fetchGitHubOverview(options: {
  token?: string | null;
  username?: string | null;
  days?: 7 | 30;
}): Promise<GitHubOverviewData> {
  const token = options.token?.trim() || null;
  const username = options.username?.trim() || null;
  const days = options.days === 30 ? 30 : 7;

  if (!token && !username) {
    return {
      configured: false,
      authenticatedMode: "none",
      user: null,
      repos: [],
      recentCommits: [],
      dailyCommits: [],
      languageBreakdown: [],
      error: null,
    };
  }

  try {
    const rawUser = token
      ? await githubFetch<RawGitHubUser>("/user", { token })
      : await githubFetch<RawGitHubUser>(
          `/users/${encodeURIComponent(username!)}`
        );

    const user = normalizeUser(rawUser);

    const rawRepos = token
      ? await githubFetch<RawGitHubRepo[]>("/user/repos", {
          token,
          params: {
            sort: "pushed",
            direction: "desc",
            affiliation: "owner,collaborator",
            per_page: 50,
          },
        })
      : await githubFetch<RawGitHubRepo[]>(
          `/users/${encodeURIComponent(user.login)}/repos`,
          {
            params: {
              sort: "pushed",
              direction: "desc",
              per_page: 50,
            },
          }
        );

    const repos = rawRepos.map(normalizeRepo);

    // Fetch recent commits for top 4 recently pushed repos + user events for daily coding progress
    const topRepos = repos.slice(0, 4);
    const [commitBatches, rawEvents] = await Promise.all([
      Promise.all(
        topRepos.map((r) =>
          fetchGitHubRepoCommits(r.owner, r.name, token, 8).catch(() => [])
        )
      ),
      githubFetch<RawGitHubEvent[]>(
        token
          ? `/users/${encodeURIComponent(user.login)}/events`
          : `/users/${encodeURIComponent(user.login)}/events/public`,
        {
          token,
          params: { per_page: 100 },
        }
      ).catch(() => []),
    ]);

    const mergedCommits = commitBatches
      .flat()
      .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));

    // Build daily commit counts across the requested window
    const dailyMap = new Map<string, number>();
    const now = new Date();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      dailyMap.set(d.toISOString().slice(0, 10), 0);
    }

    const seenShas = new Set<string>();
    for (const ev of rawEvents) {
      if (ev.type !== "PushEvent" || !ev.created_at) continue;
      const key = ev.created_at.slice(0, 10);
      if (!dailyMap.has(key)) continue;
      const evCommits = ev.payload?.commits ?? [];
      if (evCommits.length > 0) {
        let added = 0;
        for (const ec of evCommits) {
          if (ec.sha) seenShas.add(ec.sha);
          added += 1;
        }
        dailyMap.set(key, (dailyMap.get(key) ?? 0) + added);
      } else {
        dailyMap.set(
          key,
          (dailyMap.get(key) ?? 0) + (ev.payload?.size ?? 1)
        );
      }
    }

    // Supplement with direct repo commits if events API omits private/older pushes
    for (const c of mergedCommits) {
      if (seenShas.has(c.sha)) continue;
      const key = c.date.slice(0, 10);
      if (dailyMap.has(key)) {
        dailyMap.set(key, (dailyMap.get(key) ?? 0) + 1);
      }
    }

    const dailyCommits: GitHubDailyCommitPoint[] = Array.from(
      dailyMap.entries()
    ).map(([dateKey, commits]) => ({ dateKey, commits }));

    // Language breakdown across repositories
    const langCounts = new Map<string, number>();
    for (const r of repos) {
      const lang = r.language || "Other";
      langCounts.set(lang, (langCounts.get(lang) ?? 0) + 1);
    }
    const languageBreakdown = Array.from(langCounts.entries())
      .map(([language, count]) => ({ language, count }))
      .sort((a, b) => b.count - a.count);

    return {
      configured: true,
      authenticatedMode: token ? "token" : "public",
      user,
      repos,
      recentCommits: mergedCommits.slice(0, 25),
      dailyCommits,
      languageBreakdown,
      error: null,
    };
  } catch (err) {
    const message =
      err instanceof GitHubApiError
        ? err.message
        : "Unable to load GitHub data right now.";
    return {
      configured: true,
      authenticatedMode: token ? "token" : "public",
      user: null,
      repos: [],
      recentCommits: [],
      dailyCommits: [],
      languageBreakdown: [],
      error: message,
    };
  }
}
