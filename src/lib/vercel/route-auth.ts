import { NextResponse } from "next/server";
import { resolveServerCredentials } from "../auth/session";
import { VercelApiError } from "./client";

export async function requireVercelCredentials() {
  const creds = await resolveServerCredentials();
  if (!creds.session || !creds.vercelToken) {
    return {
      ok: false as const,
      response: NextResponse.json(
        {
          error: "Authentication required. Sign in from the profile menu to load Vercel data.",
          code: "unauthenticated",
        },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      ),
    };
  }
  return {
    ok: true as const,
    session: creds.session,
    vercelToken: creds.vercelToken,
    defaultTeamId: creds.defaultTeamId,
    blobStores: creds.blobStores,
    githubToken: creds.githubToken,
    githubUsername: creds.githubUsername,
  };
}

export function handleVercelRouteError(err: unknown) {
  if (err instanceof VercelApiError) {
    return NextResponse.json(
      {
        error: err.message,
        code: err.code,
        retryAfterSeconds: err.retryAfterSeconds,
      },
      {
        status: err.status,
        headers: {
          "Cache-Control": "no-store",
          ...(err.retryAfterSeconds
            ? { "Retry-After": String(err.retryAfterSeconds) }
            : {}),
        },
      }
    );
  }
  return NextResponse.json(
    { error: "Unexpected error communicating with Vercel REST API." },
    { status: 500, headers: { "Cache-Control": "no-store" } }
  );
}
