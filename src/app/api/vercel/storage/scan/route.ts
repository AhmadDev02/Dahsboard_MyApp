import { NextRequest, NextResponse } from "next/server";
import { buildStorageOverview, scanBlobStore } from "@/lib/vercel/blob";
import { requireVercelCredentials } from "@/lib/vercel/route-auth";

export async function POST(request: NextRequest) {
  const auth = await requireVercelCredentials();
  if (!auth.ok) {
    return auth.response;
  }

  if (auth.blobStores.length === 0) {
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

  const overview = buildStorageOverview(auth.blobStores);
  return NextResponse.json(overview, {
    headers: { "Cache-Control": "no-store" },
  });
}
