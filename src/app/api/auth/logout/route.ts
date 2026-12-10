import { NextResponse } from "next/server";
import { clearSessionCookie, getPublicAuthSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function POST() {
  await clearSessionCookie();
  const session = await getPublicAuthSession();
  return NextResponse.json(session, {
    headers: { "Cache-Control": "no-store" },
  });
}
