import { NextRequest, NextResponse } from "next/server";
import {
  handleVercelRouteError,
  requireVercelCredentials,
} from "@/lib/vercel/route-auth";
import { fetchDeployments } from "@/lib/vercel/services";

export async function GET(request: NextRequest) {
  const auth = await requireVercelCredentials();
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const { searchParams } = new URL(request.url);
    const teamId = searchParams.get("teamId") ?? auth.defaultTeamId;
    const projectId = searchParams.get("projectId") ?? undefined;
    const target = searchParams.get("target") ?? undefined;
    const state = searchParams.get("state") ?? undefined;
    const sinceRaw = searchParams.get("since");
    const untilRaw = searchParams.get("until");
    const limitRaw = searchParams.get("limit");

    const since = sinceRaw ? Number.parseInt(sinceRaw, 10) : undefined;
    const until = untilRaw ? Number.parseInt(untilRaw, 10) : undefined;
    const limit = limitRaw ? Math.min(Number.parseInt(limitRaw, 10), 100) : 50;

    const result = await fetchDeployments(auth.vercelToken, teamId, {
      projectId,
      target,
      state,
      since: Number.isFinite(since) ? since : undefined,
      until: Number.isFinite(until) ? until : undefined,
      limit: Number.isFinite(limit) ? limit : 50,
    });

    return NextResponse.json(
      {
        ...result,
        syncedAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return handleVercelRouteError(err);
  }
}
