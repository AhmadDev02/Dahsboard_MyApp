import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getPublicAuthSession,
  readSessionFromCookies,
  verifyDashboardPassword,
  writeSessionCookie,
} from "@/lib/auth/session";
import { VercelApiError } from "@/lib/vercel/client";
import { fetchVercelUser } from "@/lib/vercel/services";

export const dynamic = "force-dynamic";

const LoginSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("token"),
    token: z.string().trim().min(10, "Vercel Access Token is required"),
    teamId: z.string().trim().optional().nullable(),
  }),
  z.object({
    mode: z.literal("server"),
    password: z.string().min(1, "Dashboard password is required"),
    teamId: z.string().trim().optional().nullable(),
  }),
]);

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Invalid login request payload.",
        },
        { status: 400 }
      );
    }

    const existing = await readSessionFromCookies();
    const data = parsed.data;

    let tokenToVerify: string | null = null;
    let authMode: "token" | "server" = data.mode;

    if (data.mode === "server") {
      const serverToken = process.env.VERCEL_ACCESS_TOKEN?.trim();
      const serverPassword = process.env.DASHBOARD_LOGIN_PASSWORD?.trim();

      if (!serverToken) {
        return NextResponse.json(
          {
            error:
              "Server VERCEL_ACCESS_TOKEN is not configured. Use Vercel Access Token sign-in instead.",
          },
          { status: 400 }
        );
      }

      if (!serverPassword) {
        return NextResponse.json(
          {
            error:
              "Server password protection (DASHBOARD_LOGIN_PASSWORD) is not configured. Sign in with your Vercel Access Token directly.",
          },
          { status: 403 }
        );
      }

      if (!verifyDashboardPassword(data.password)) {
        return NextResponse.json(
          { error: "Incorrect dashboard password." },
          { status: 401 }
        );
      }

      tokenToVerify = serverToken;
      authMode = "server";
    } else {
      tokenToVerify = data.token;
      authMode = "token";
    }

    const user = await fetchVercelUser(tokenToVerify);

    await writeSessionCookie({
      user,
      authMode,
      customToken: authMode === "token" ? tokenToVerify : undefined,
      defaultTeamId: data.teamId?.trim() || existing?.defaultTeamId || null,
      customBlobStores: existing?.customBlobStores ?? [],
      issuedAt: Date.now(),
    });

    const publicSession = await getPublicAuthSession();
    return NextResponse.json(publicSession, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (err instanceof VercelApiError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: "Unable to sign in right now. Please try again." },
      { status: 500 }
    );
  }
}
