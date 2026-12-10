import { NextRequest, NextResponse } from "next/server";
import {
  handleVercelRouteError,
  requireVercelCredentials,
} from "@/lib/vercel/route-auth";
import { fetchProjectDetail, fetchVercelTeams } from "@/lib/vercel/services";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) {
  const auth = await requireVercelCredentials();
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const { projectId } = await context.params;
    const { searchParams } = new URL(request.url);
    const teamId = searchParams.get("teamId") ?? auth.defaultTeamId;

    const teams = await fetchVercelTeams(auth.vercelToken).catch(() => []);
    const activeTeam =
      teamId && teamId !== "personal"
        ? teams.find((t) => t.id === teamId) ?? null
        : null;
    const accountSlug = activeTeam?.slug ?? auth.session.user.username;

    const project = await fetchProjectDetail(
      auth.vercelToken,
      projectId,
      teamId,
      accountSlug
    );

    return NextResponse.json(
      { project, syncedAt: new Date().toISOString() },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return handleVercelRouteError(err);
  }
}
