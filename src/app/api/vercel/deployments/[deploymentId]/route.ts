import { NextRequest, NextResponse } from "next/server";
import {
  handleVercelRouteError,
  requireVercelCredentials,
} from "@/lib/vercel/route-auth";
import { fetchDeploymentDetail } from "@/lib/vercel/services";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ deploymentId: string }> }
) {
  const auth = await requireVercelCredentials();
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const { deploymentId } = await context.params;
    const { searchParams } = new URL(request.url);
    const teamId = searchParams.get("teamId") ?? auth.defaultTeamId;

    const deployment = await fetchDeploymentDetail(
      auth.vercelToken,
      deploymentId,
      teamId
    );

    return NextResponse.json(
      { deployment, syncedAt: new Date().toISOString() },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return handleVercelRouteError(err);
  }
}
