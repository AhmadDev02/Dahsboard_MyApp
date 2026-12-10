const VERCEL_API_BASE = "https://api.vercel.com";

export class VercelApiError extends Error {
  status: number;
  code: string;
  retryAfterSeconds?: number;

  constructor(
    message: string,
    status: number,
    code = "vercel_api_error",
    retryAfterSeconds?: number
  ) {
    super(message);
    this.name = "VercelApiError";
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface VercelFetchOptions {
  token: string;
  teamId?: string | null;
  params?: Record<string, string | number | boolean | undefined | null>;
  timeoutMs?: number;
  rawText?: boolean;
}

const ALLOWED_PATH_PREFIXES = [
  "/v2/user",
  "/v2/teams",
  "/v9/projects",
  "/v6/deployments",
  "/v13/deployments",
  "/v2/deployments",
  "/v1/billing/charges",
  "/v1/storage/stores",
  "/storage/stores",
];

function validateApiPath(path: string): void {
  if (!path.startsWith("/")) {
    throw new VercelApiError("Invalid Vercel API path", 400, "invalid_path");
  }
  const allowed = ALLOWED_PATH_PREFIXES.some((prefix) =>
    path.startsWith(prefix)
  );
  if (!allowed) {
    throw new VercelApiError(
      "Endpoint path is not allowlisted",
      403,
      "forbidden_endpoint"
    );
  }
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function vercelFetch<T>(
  path: string,
  options: VercelFetchOptions
): Promise<T> {
  validateApiPath(path);

  const token = options.token?.trim();
  if (!token) {
    throw new VercelApiError(
      "Vercel Access Token is missing",
      401,
      "missing_token"
    );
  }

  const url = new URL(path, VERCEL_API_BASE);
  for (const [key, value] of Object.entries(options.params ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }

  if (options.teamId && options.teamId !== "personal") {
    url.searchParams.set("teamId", options.teamId);
  }

  const maxAttempts = 2;
  let lastError: VercelApiError | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(
      () => controller.abort(),
      options.timeoutMs ?? 12000
    );

    try {
      const response = await fetch(url.toString(), {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: options.rawText
            ? "application/jsonl, application/json, text/plain"
            : "application/json",
        },
        cache: "no-store",
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        if (options.rawText) {
          return (await response.text()) as T;
        }
        return (await response.json()) as T;
      }

      const retryAfterHeader = response.headers.get("retry-after");
      const retryAfterSeconds = retryAfterHeader
        ? Number.parseInt(retryAfterHeader, 10)
        : undefined;

      let errorMessage = `Vercel API returned HTTP ${response.status}`;
      let errorCode = "vercel_api_error";

      try {
        const body = (await response.json()) as {
          error?: { message?: string; code?: string };
          message?: string;
        };
        if (body?.error?.message) {
          errorMessage = body.error.message;
        } else if (body?.message) {
          errorMessage = body.message;
        }
        if (body?.error?.code) {
          errorCode = body.error.code;
        }
      } catch {
        // Non-JSON error body
      }

      if (response.status === 401) {
        throw new VercelApiError(
          "Unauthorized: Vercel Access Token is invalid or expired.",
          401,
          "unauthorized"
        );
      }

      if (response.status === 403) {
        throw new VercelApiError(
          `Forbidden: Token lacks permission for ${path}.`,
          403,
          "forbidden"
        );
      }

      if (response.status === 429) {
        lastError = new VercelApiError(
          "Rate limited by Vercel REST API. Wait before retrying.",
          429,
          "rate_limited",
          Number.isFinite(retryAfterSeconds) ? retryAfterSeconds : 10
        );
        if (attempt < maxAttempts && (retryAfterSeconds ?? 1) <= 3) {
          await sleep(((retryAfterSeconds ?? 1) + 0.2) * 1000);
          continue;
        }
        throw lastError;
      }

      if (response.status >= 500 && attempt < maxAttempts) {
        lastError = new VercelApiError(
          errorMessage,
          response.status,
          errorCode
        );
        await sleep(500);
        continue;
      }

      throw new VercelApiError(errorMessage, response.status, errorCode);
    } catch (err) {
      clearTimeout(timeoutId);
      if (err instanceof VercelApiError) {
        throw err;
      }
      if (err instanceof Error && err.name === "AbortError") {
        lastError = new VercelApiError(
          "Vercel API request timed out.",
          504,
          "timeout"
        );
        if (attempt < maxAttempts) {
          continue;
        }
        throw lastError;
      }
      throw new VercelApiError(
        "Failed to reach Vercel REST API.",
        502,
        "network_error"
      );
    }
  }

  throw (
    lastError ??
    new VercelApiError("Unexpected Vercel API failure", 500, "unknown")
  );
}
