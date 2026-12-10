import { NextResponse } from "next/server";
import type { ConnectionHealth } from "@/lib/types";
import { VercelApiError } from "@/lib/vercel/client";
import { requireVercelCredentials } from "@/lib/vercel/route-auth";
import { fetchVercelTeams, fetchVercelUser } from "@/lib/vercel/services";

export async function GET() {
  const auth = await requireVercelCredentials();
  if (!auth.ok) {
    const health: ConnectionHealth = {
      state: "disconnected",
      message: "Sign in via the profile menu to connect your Vercel account.",
      checkedAt: new Date().toISOString(),
    };
    return NextResponse.json(
      { health, user: null, teams: [] },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const [user, teams] = await Promise.all([
      fetchVercelUser(auth.vercelToken),
      fetchVercelTeams(auth.vercelToken).catch(() => []),
    ]);

    const health: ConnectionHealth = {
      state: "connected",
      message: "Connected to Vercel REST API.",
      checkedAt: new Date().toISOString(),
    };

    return NextResponse.json(
      { health, user, teams },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    let health: ConnectionHealth;
    let status = 500;

    if (err instanceof VercelApiError) {
      status = err.status;
      health = {
        state:
          err.status === 401
            ? "unauthorized"
            : err.status === 429
              ? "rate_limited"
              : "error",
        message: err.message,
        checkedAt: new Date().toISOString(),
        retryAfterSeconds: err.retryAfterSeconds,
      };
    } else {
      health = {
        state: "error",
        message: "Failed to verify Vercel API connection.",
        checkedAt: new Date().toISOString(),
      };
    }

    return NextResponse.json(
      { health, user: null, teams: [] },
      { status, headers: { "Cache-Control": "no-store" } }
    );
  }
}
