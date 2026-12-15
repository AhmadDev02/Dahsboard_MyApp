const GITHUB_API_BASE = "https://api.github.com";
const GITHUB_API_VERSION = "2026-03-10";

export class GitHubApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code = "github_api_error") {
    super(message);
    this.name = "GitHubApiError";
    this.status = status;
    this.code = code;
  }
}

const ALLOWED_GITHUB_PREFIXES = [
  "/user",
  "/users/",
  "/repos/",
];

function validateGitHubPath(path: string): void {
  if (!path.startsWith("/")) {
    throw new GitHubApiError("Invalid GitHub API path", 400, "invalid_path");
  }
  const allowed = ALLOWED_GITHUB_PREFIXES.some((prefix) =>
    path.startsWith(prefix)
  );
  if (!allowed) {
    throw new GitHubApiError(
      "GitHub endpoint path is not allowlisted",
      403,
      "forbidden_endpoint"
    );
  }
}

export interface GitHubFetchOptions {
  token?: string | null;
  params?: Record<string, string | number | undefined | null>;
  timeoutMs?: number;
}

export async function githubFetch<T>(
  path: string,
  options: GitHubFetchOptions = {}
): Promise<T> {
  validateGitHubPath(path);

  const url = new URL(path, GITHUB_API_BASE);
  for (const [key, value] of Object.entries(options.params ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": GITHUB_API_VERSION,
    "User-Agent": "My-AhDev-App-Dashboard",
  };

  const token = options.token?.trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(),
    options.timeoutMs ?? 12000
  );

  try {
    const response = await fetch(url.toString(), {
      method: "GET",
      headers,
      cache: "no-store",
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (response.ok) {
      return (await response.json()) as T;
    }

    let message = `GitHub API returned HTTP ${response.status}`;
    try {
      const body = (await response.json()) as { message?: string };
      if (body?.message) message = body.message;
    } catch {
      // Ignore parse error
    }

    if (response.status === 401) {
      throw new GitHubApiError(
        "GitHub token is invalid or expired.",
        401,
        "unauthorized"
      );
    }
    if (response.status === 403 || response.status === 429) {
      throw new GitHubApiError(
        `GitHub API rate limit or permission error: ${message}`,
        response.status,
        "rate_limited"
      );
    }

    throw new GitHubApiError(message, response.status);
  } catch (err) {
    clearTimeout(timeoutId);
    if (err instanceof GitHubApiError) {
      throw err;
    }
    if (err instanceof Error && err.name === "AbortError") {
      throw new GitHubApiError("GitHub API request timed out.", 504, "timeout");
    }
    throw new GitHubApiError(
      "Failed to reach GitHub REST API.",
      502,
      "network_error"
    );
  }
}
