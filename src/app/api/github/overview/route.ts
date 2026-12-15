import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { writeSessionCookie } from "@/lib/auth/session";
import { fetchGitHubOverview } from "@/lib/github/services";
import { requireVercelCredentials } from "@/lib/vercel/route-auth";

export const dynamic = "force-dynamic";

const ConnectGitHubSchema = z.object({
  token: z.string().trim().optional().nullable(),
  username: z.string().trim().optional().nullable(),
});

export async function GET(request: NextRequest) {
  const auth = await requireVercelCredentials();
  if (!auth.ok) {
    return auth.response;
  }

  const { searchParams } = new URL(request.url);
  const daysParam = Number.parseInt(searchParams.get("days") ?? "7", 10);
  const days = daysParam === 30 ? 30 : 7;

  const overview = await fetchGitHubOverview({
    token: auth.githubToken,
    username: auth.githubUsername,
    days,
  });

  return NextResponse.json(
    {
      ...overview,
      syncedAt: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: NextRequest) {
  const auth = await requireVercelCredentials();
  if (!auth.ok) {
    return auth.response;
  }

  const body = await request.json();
  const parsed = ConnectGitHubSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid GitHub configuration payload." },
      { status: 400 }
    );
  }

  const nextToken = parsed.data.token?.trim() || undefined;
  const nextUsername = parsed.data.username?.trim() || undefined;

  if (!nextToken && !nextUsername) {
    return NextResponse.json(
      { error: "Provide a GitHub Personal Access Token or GitHub Username." },
      { status: 400 }
    );
  }

  const verified = await fetchGitHubOverview({
    token: nextToken ?? null,
    username: nextUsername ?? null,
    days: 7,
  });

  if (verified.error) {
    return NextResponse.json({ error: verified.error }, { status: 400 });
  }

  await writeSessionCookie({
    ...auth.session,
    customGitHubToken: nextToken,
    customGitHubUsername: verified.user?.login ?? nextUsername,
  });

  return NextResponse.json(
    {
      ...verified,
      syncedAt: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function DELETE() {
  const auth = await requireVercelCredentials();
  if (!auth.ok) {
    return auth.response;
  }

  await writeSessionCookie({
    ...auth.session,
    customGitHubToken: undefined,
    customGitHubUsername: undefined,
  });

  const fallback = await fetchGitHubOverview({
    token: process.env.GITHUB_TOKEN?.trim() || null,
    username: process.env.GITHUB_USERNAME?.trim() || null,
    days: 7,
  });

  return NextResponse.json(
    {
      ...fallback,
      syncedAt: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
