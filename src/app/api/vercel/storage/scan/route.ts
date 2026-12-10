import { NextRequest, NextResponse } from "next/server";
import { buildStorageOverview, scanBlobStore } from "@/lib/vercel/blob";
import { requireVercelCredentials } from "@/lib/vercel/route-auth";
import { fetchVercelBlobStores } from "@/lib/vercel/services";

export async function POST(request: NextRequest) {
  const auth = await requireVercelCredentials();
  if (!auth.ok) {
    return auth.response;
  }

  const { searchParams } = new URL(request.url);
  const teamId = searchParams.get("teamId") ?? auth.defaultTeamId;
  const apiBlobStores = await fetchVercelBlobStores(auth.vercelToken, teamId);

  if (auth.blobStores.length === 0 && apiBlobStores.length === 0) {
    return NextResponse.json(buildStorageOverview([]), {
      headers: { "Cache-Control": "no-store" },
    });
  }

  let targetStoreId: string | undefined;
  try {
    const body = (await request.json()) as { storeId?: string };
    targetStoreId = body?.storeId;
  } catch {
    // Empty body means scan all configured stores
  }

  const storesToScan = targetStoreId
    ? auth.blobStores.filter((s) => s.id === targetStoreId)
    : auth.blobStores;

  await Promise.all(storesToScan.map((store) => scanBlobStore(store)));

  const overview = buildStorageOverview(
    auth.blobStores,
    undefined,
    apiBlobStores
  );
  return NextResponse.json(overview, {
    headers: { "Cache-Control": "no-store" },
  });
}
