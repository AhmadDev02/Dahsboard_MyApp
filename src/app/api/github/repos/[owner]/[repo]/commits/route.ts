import { NextRequest, NextResponse } from "next/server";
import { GitHubApiError } from "@/lib/github/client";
import { fetchGitHubRepoCommits } from "@/lib/github/services";
import { requireVercelCredentials } from "@/lib/vercel/route-auth";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ owner: string; repo: string }> }
) {
  const auth = await requireVercelCredentials();
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const { owner, repo } = await context.params;
    const { searchParams } = new URL(request.url);
    const limitParam = Number.parseInt(searchParams.get("limit") ?? "25", 10);
    const limit = Number.isFinite(limitParam) ? Math.min(limitParam, 50) : 25;

    const commits = await fetchGitHubRepoCommits(
      owner,
      repo,
      auth.githubToken,
      limit
    );

    return NextResponse.json(
      {
        commits,
        syncedAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    if (err instanceof GitHubApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Unable to load repository commits from GitHub." },
      { status: 500 }
    );
  }
}
