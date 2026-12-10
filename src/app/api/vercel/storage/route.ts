import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { writeSessionCookie } from "@/lib/auth/session";
import { buildStorageOverview, scanBlobStore } from "@/lib/vercel/blob";
import { requireVercelCredentials } from "@/lib/vercel/route-auth";
import { fetchVercelBlobStores } from "@/lib/vercel/services";

const AddBlobStoreSchema = z.object({
  name: z.string().trim().min(1, "Store name is required").max(80),
  token: z
    .string()
    .trim()
    .min(12, "Vercel Blob Read/Write token is required"),
  projectName: z.string().trim().max(100).optional().nullable(),
  region: z.string().trim().max(40).optional().nullable(),
});

export async function GET(request: NextRequest) {
  const auth = await requireVercelCredentials();
  if (!auth.ok) {
    return auth.response;
  }

  const { searchParams } = new URL(request.url);
  const prefix = searchParams.get("prefix") ?? undefined;
  const teamId = searchParams.get("teamId") ?? auth.defaultTeamId;
  const apiBlobStores = await fetchVercelBlobStores(auth.vercelToken, teamId);
  const overview = buildStorageOverview(auth.blobStores, prefix, apiBlobStores);

  return NextResponse.json(overview, {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireVercelCredentials();
  if (!auth.ok) {
    return auth.response;
  }

  const body = await request.json();
  const parsed = AddBlobStoreSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid store details." },
      { status: 400 }
    );
  }

  const newStore = {
    id: `session_blob_${crypto.randomBytes(4).toString("hex")}`,
    name: parsed.data.name,
    token: parsed.data.token,
    projectName: parsed.data.projectName || null,
    region: parsed.data.region || null,
  };

  // Validate token immediately with an explicit scan before saving to encrypted session cookie
  const scanResult = await scanBlobStore({ ...newStore, source: "session" });
  if (scanResult.snapshot.status === "error") {
    return NextResponse.json(
      {
        error:
          scanResult.snapshot.error ||
          "Could not access Blob store with the provided token.",
      },
      { status: 400 }
    );
  }

  const updatedCustom = [...(auth.session.customBlobStores ?? []), newStore];
  await writeSessionCookie({
    ...auth.session,
    customBlobStores: updatedCustom,
  });

  const mergedStores = [
    ...auth.blobStores,
    { ...newStore, source: "session" as const },
  ];
  const overview = buildStorageOverview(mergedStores);
  return NextResponse.json(overview, {
    status: 201,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireVercelCredentials();
  if (!auth.ok) {
    return auth.response;
  }

  const { searchParams } = new URL(request.url);
  const storeId = searchParams.get("storeId");
  if (!storeId) {
    return NextResponse.json(
      { error: "storeId query parameter is required." },
      { status: 400 }
    );
  }

  const updatedCustom = (auth.session.customBlobStores ?? []).filter(
    (s) => s.id !== storeId
  );

  await writeSessionCookie({
    ...auth.session,
    customBlobStores: updatedCustom,
  });

  const remaining = auth.blobStores.filter(
    (s) => s.source === "env" || s.id !== storeId
  );
  const overview = buildStorageOverview(remaining);

  return NextResponse.json(overview, {
    headers: { "Cache-Control": "no-store" },
  });
}
