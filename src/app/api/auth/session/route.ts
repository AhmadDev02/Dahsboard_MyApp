import { NextResponse } from "next/server";
import { getPublicAuthSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getPublicAuthSession();
  return NextResponse.json(session, {
    headers: { "Cache-Control": "no-store" },
  });
}
