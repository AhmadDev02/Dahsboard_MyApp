import { NextRequest, NextResponse } from "next/server";
import { fetchGitHubOverview } from "@/lib/github/services";
import { buildStorageOverview } from "@/lib/vercel/blob";
import { VercelApiError } from "@/lib/vercel/client";
import { requireVercelCredentials } from "@/lib/vercel/route-auth";
import {
  fetchBillingUsageSummary,
  fetchDeployments,
  fetchProjects,
  fetchVercelBlobStores,
  fetchVercelTeams,
} from "@/lib/vercel/services";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireVercelCredentials();
  if (!auth.ok) {
    return auth.response;
  }

  const { searchParams } = new URL(request.url);
  const requestedTeamId = searchParams.get("teamId") ?? auth.defaultTeamId;
  const daysParam = Number.parseInt(searchParams.get("days") ?? "7", 10);
  const days = daysParam === 30 ? 30 : 7;
  const sinceMs = Date.now() - days * 24 * 60 * 60 * 1000;

  const partialErrors: string[] = [];

  const teamsResult = await fetchVercelTeams(auth.vercelToken).catch((err) => {
    partialErrors.push(
      err instanceof VercelApiError
        ? `Teams: ${err.message}`
        : "Teams could not be loaded."
    );
    return [];
  });

  const activeTeam =
    requestedTeamId && requestedTeamId !== "personal"
      ? teamsResult.find((t) => t.id === requestedTeamId) ?? null
      : null;

  const accountSlug = activeTeam?.slug ?? auth.session.user.username;

  const [
    projectsResult,
    deploymentsResult,
    billingResult,
    apiBlobStores,
    githubResult,
  ] = await Promise.all([
    fetchProjects(auth.vercelToken, requestedTeamId, accountSlug).catch(
      (err) => {
        partialErrors.push(
          err instanceof VercelApiError
            ? `Projects: ${err.message}`
            : "Projects could not be loaded."
        );
        return null;
      }
    ),
    fetchDeployments(auth.vercelToken, requestedTeamId, {
      since: sinceMs,
      limit: 100,
    }).catch((err) => {
      partialErrors.push(
        err instanceof VercelApiError
          ? `Deployments: ${err.message}`
          : "Recent deployments could not be loaded."
      );
      return null;
    }),
    fetchBillingUsageSummary(auth.vercelToken, requestedTeamId),
    fetchVercelBlobStores(auth.vercelToken, requestedTeamId),
    fetchGitHubOverview({
      token: auth.githubToken,
      username: auth.githubUsername,
      days,
    }),
  ]);

  if (projectsResult === null && deploymentsResult === null) {
    return NextResponse.json(
      {
        error:
          partialErrors.join(" ") ||
          "Failed to load projects and deployments from Vercel.",
      },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (githubResult.error) {
    partialErrors.push(`GitHub: ${githubResult.error}`);
  }

  const storage = buildStorageOverview(
    auth.blobStores,
    undefined,
    apiBlobStores
  );

  return NextResponse.json(
    {
      scope: {
        teamId: requestedTeamId ?? "personal",
        accountLabel: activeTeam?.name ?? auth.session.user.username,
        days,
      },
      teams: teamsResult,
      projects: projectsResult ?? [],
      deployments: deploymentsResult?.deployments ?? [],
      billing: billingResult,
      storage,
      github: githubResult,
      partialErrors,
      syncedAt: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
