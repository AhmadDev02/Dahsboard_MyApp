import { list, type ListBlobResult } from "@vercel/blob";
import type { StoredBlobStore } from "../auth/session";
import type {
  BlobItemPublic,
  BlobStoreSnapshot,
  StorageOverviewResponse,
} from "../types";

interface CachedStoreResult {
  snapshot: BlobStoreSnapshot;
  items: BlobItemPublic[];
}

const globalForBlobCache = globalThis as unknown as {
  __vccBlobCache?: Map<string, CachedStoreResult>;
};

function getCache(): Map<string, CachedStoreResult> {
  if (!globalForBlobCache.__vccBlobCache) {
    globalForBlobCache.__vccBlobCache = new Map();
  }
  return globalForBlobCache.__vccBlobCache;
}

const MAX_SCAN_PAGES = 25;

export async function scanBlobStore(
  store: StoredBlobStore & { source: "env" | "session" }
): Promise<CachedStoreResult> {
  const cache = getCache();
  let cursor: string | undefined = undefined;
  let totalBytes = 0;
  let blobCount = 0;
  let truncated = false;
  const items: BlobItemPublic[] = [];

  try {
    for (let page = 0; page < MAX_SCAN_PAGES; page++) {
      const result: ListBlobResult = await list({
        token: store.token,
        cursor,
        limit: 1000,
      });

      for (const blob of result.blobs) {
        totalBytes += blob.size;
        blobCount += 1;
        if (items.length < 500) {
          items.push({
            pathname: blob.pathname,
            size: blob.size,
            uploadedAt:
              blob.uploadedAt instanceof Date
                ? blob.uploadedAt.toISOString()
                : String(blob.uploadedAt),
            contentType: null,
            storeId: store.id,
            storeName: store.name,
            url: blob.url ?? null,
          });
        }
      }

      if (!result.hasMore || !result.cursor) {
        break;
      }
      if (page === MAX_SCAN_PAGES - 1) {
        truncated = true;
      }
      cursor = result.cursor;
    }

    const entry: CachedStoreResult = {
      snapshot: {
        id: store.id,
        name: store.name,
        projectName: store.projectName,
        region: store.region,
        source: store.source,
        status: "connected",
        blobCount,
        totalBytes,
        lastScannedAt: new Date().toISOString(),
        error: null,
        truncated,
      },
      items,
    };

    cache.set(store.id, entry);
    return entry;
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to scan Vercel Blob store";
    const failedEntry: CachedStoreResult = {
      snapshot: {
        id: store.id,
        name: store.name,
        projectName: store.projectName,
        region: store.region,
        source: store.source,
        status: "error",
        blobCount: null,
        totalBytes: null,
        lastScannedAt: new Date().toISOString(),
        error: message,
        truncated: false,
      },
      items: [],
    };
    cache.set(store.id, failedEntry);
    return failedEntry;
  }
}

export function buildStorageOverview(
  stores: Array<StoredBlobStore & { source: "env" | "session" }>,
  prefixFilter?: string,
  apiDiscoveredStores: BlobStoreSnapshot[] = []
): StorageOverviewResponse {
  if (stores.length === 0 && apiDiscoveredStores.length === 0) {
    return {
      configured: false,
      stores: [],
      totalStores: 0,
      totalFiles: null,
      totalBytes: null,
      largestStore: null,
      lastScannedAt: null,
      items: [],
    };
  }

  const cache = getCache();
  const snapshots: BlobStoreSnapshot[] = [];
  const allItems: BlobItemPublic[] = [];

  let totalFiles = 0;
  let totalBytes = 0;
  let hasAnyScanned = false;
  let largestStore: { id: string; name: string; totalBytes: number } | null =
    null;
  let latestScanIso: string | null = null;

  for (const store of stores) {
    const cached = cache.get(store.id);
    if (!cached) {
      snapshots.push({
        id: store.id,
        name: store.name,
        projectName: store.projectName,
        region: store.region,
        source: store.source,
        status: "idle",
        blobCount: null,
        totalBytes: null,
        lastScannedAt: null,
        error: null,
        truncated: false,
      });
      continue;
    }

    snapshots.push(cached.snapshot);

    if (
      cached.snapshot.status === "connected" &&
      cached.snapshot.totalBytes !== null &&
      cached.snapshot.blobCount !== null
    ) {
      hasAnyScanned = true;
      totalFiles += cached.snapshot.blobCount;
      totalBytes += cached.snapshot.totalBytes;

      if (
        !largestStore ||
        cached.snapshot.totalBytes > largestStore.totalBytes
      ) {
        largestStore = {
          id: cached.snapshot.id,
          name: cached.snapshot.name,
          totalBytes: cached.snapshot.totalBytes,
        };
      }
    }

    if (
      cached.snapshot.lastScannedAt &&
      (!latestScanIso || cached.snapshot.lastScannedAt > latestScanIso)
    ) {
      latestScanIso = cached.snapshot.lastScannedAt;
    }

    allItems.push(...cached.items);
  }

  for (const apiStore of apiDiscoveredStores) {
    const alreadyCovered = snapshots.some(
      (s) => s.id === apiStore.id || s.name === apiStore.name
    );
    if (alreadyCovered) {
      continue;
    }
    snapshots.push(apiStore);
    if (apiStore.totalBytes !== null && apiStore.blobCount !== null) {
      hasAnyScanned = true;
      totalFiles += apiStore.blobCount;
      totalBytes += apiStore.totalBytes;

      if (!largestStore || apiStore.totalBytes > largestStore.totalBytes) {
        largestStore = {
          id: apiStore.id,
          name: apiStore.name,
          totalBytes: apiStore.totalBytes,
        };
      }
    }
    if (
      apiStore.lastScannedAt &&
      (!latestScanIso || apiStore.lastScannedAt > latestScanIso)
    ) {
      latestScanIso = apiStore.lastScannedAt;
    }
  }

  const normalizedPrefix = prefixFilter?.trim().toLowerCase();
  const filteredItems = normalizedPrefix
    ? allItems.filter((item) =>
        item.pathname.toLowerCase().includes(normalizedPrefix)
      )
    : allItems;

  return {
    configured: true,
    stores: snapshots,
    totalStores: snapshots.length,
    totalFiles: hasAnyScanned ? totalFiles : null,
    totalBytes: hasAnyScanned ? totalBytes : null,
    largestStore,
    lastScannedAt: latestScanIso,
    items: filteredItems,
  };
}
