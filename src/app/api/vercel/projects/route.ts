import { NextRequest, NextResponse } from "next/server";
import {
  handleVercelRouteError,
  requireVercelCredentials,
} from "@/lib/vercel/route-auth";
import { fetchProjects, fetchVercelTeams } from "@/lib/vercel/services";

export async function GET(request: NextRequest) {
  const auth = await requireVercelCredentials();
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const { searchParams } = new URL(request.url);
    const teamId = searchParams.get("teamId") ?? auth.defaultTeamId;
    const search = searchParams.get("search")?.trim() ?? "";

    const teams = await fetchVercelTeams(auth.vercelToken).catch(() => []);
    const activeTeam =
      teamId && teamId !== "personal"
        ? teams.find((t) => t.id === teamId) ?? null
        : null;
    const accountSlug = activeTeam?.slug ?? auth.session.user.username;

    const projects = await fetchProjects(
      auth.vercelToken,
      teamId,
      accountSlug,
      search || undefined
    );

    return NextResponse.json(
      {
        projects,
        teams,
        syncedAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return handleVercelRouteError(err);
  }
}
