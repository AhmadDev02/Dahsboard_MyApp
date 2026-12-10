"use client";

import { useCallback, useEffect, useState } from "react";
import { ExternalLinkIcon, RefreshIcon, SearchIcon } from "@/components/icons";
import { useApp } from "@/components/providers/app-provider";
import {
  EmptyStateCard,
  ErrorStateCard,
  LoadingDashboardSkeleton,
  SignInRequiredPanel,
} from "@/components/ui/view-states";
import {
  formatBytes,
  formatDateTimeWithZone,
  formatRelativeTime,
} from "@/lib/format";
import type { StorageOverviewResponse } from "@/lib/types";

export default function StoragePage() {
  const { session, sessionLoading, selectedTeamId, refreshCounter } = useApp();

  const [storage, setStorage] = useState<StorageOverviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [prefixSearch, setPrefixSearch] = useState("");

  const [showAddForm, setShowAddForm] = useState(false);
  const [storeName, setStoreName] = useState("");
  const [storeToken, setStoreToken] = useState("");
  const [storeProject, setStoreProject] = useState("");
  const [storeRegion, setStoreRegion] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [formSaving, setFormSaving] = useState(false);

  const loadStorage = useCallback(async () => {
    if (!session.authenticated) {
      setStorage(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ teamId: selectedTeamId });
      if (prefixSearch.trim()) qs.set("prefix", prefixSearch.trim());
      const res = await fetch(`/api/vercel/storage?${qs.toString()}`, {
        cache: "no-store",
      });
      const payload = (await res.json()) as StorageOverviewResponse & {
        error?: string;
      };
      if (!res.ok) {
        setError(payload.error || "Failed to load storage overview.");
        return;
      }
      setStorage(payload);
    } catch {
      setError("Network error while loading storage overview.");
    } finally {
      setLoading(false);
    }
  }, [session.authenticated, selectedTeamId, prefixSearch]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadStorage();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadStorage, refreshCounter]);

  async function handleScan(storeId?: string) {
    setScanning(true);
    setError(null);
    try {
      const res = await fetch("/api/vercel/storage/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(storeId ? { storeId } : {}),
      });
      const payload = (await res.json()) as StorageOverviewResponse & {
        error?: string;
      };
      if (!res.ok) {
        setError(payload.error || "Scan failed.");
        return;
      }
      setStorage(payload);
    } catch {
      setError("Network error while scanning Blob store.");
    } finally {
      setScanning(false);
    }
  }

  async function handleAddStore(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!storeName.trim() || !storeToken.trim()) {
      setFormError("Store name and Blob Read/Write token are required.");
      return;
    }
    setFormSaving(true);
    try {
      const res = await fetch("/api/vercel/storage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: storeName.trim(),
          token: storeToken.trim(),
          projectName: storeProject.trim() || null,
          region: storeRegion.trim() || null,
        }),
      });
      const payload = (await res.json()) as StorageOverviewResponse & {
        error?: string;
      };
      if (!res.ok) {
        setFormError(payload.error || "Failed to connect Blob store.");
        return;
      }
      setStorage(payload);
      setStoreName("");
      setStoreToken("");
      setStoreProject("");
      setStoreRegion("");
      setShowAddForm(false);
    } catch {
      setFormError("Network error while connecting Blob store.");
    } finally {
      setFormSaving(false);
    }
  }

  async function handleRemoveStore(storeId: string) {
    try {
      const res = await fetch(
        `/api/vercel/storage?storeId=${encodeURIComponent(storeId)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        const payload = (await res.json()) as StorageOverviewResponse;
        setStorage(payload);
      }
    } catch {
      // Ignore delete error
    }
  }

  if (sessionLoading) {
    return <LoadingDashboardSkeleton label="Checking session..." />;
  }

  if (!session.authenticated) {
    return <SignInRequiredPanel sectionTitle="Blob Storage" />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-[var(--foreground)] sm:text-[26px]">
            Vercel Blob Storage
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Inventory size is calculated from listed blobs and is not billing
            GB-month usage.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
          >
            {showAddForm ? "Close Form" : "Connect Blob Store"}
          </button>

          {storage?.configured ? (
            <button
              type="button"
              onClick={() => handleScan()}
              disabled={scanning}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[10px] bg-[var(--primary-fill)] px-4 text-xs font-medium text-white hover:bg-[var(--primary-hover)] disabled:opacity-60"
            >
              <RefreshIcon className="h-4 w-4" />
              <span>{scanning ? "Scanning..." : "Scan All Stores"}</span>
            </button>
          ) : null}
        </div>
      </div>

      {showAddForm ? (
        <section
          aria-labelledby="connect-blob-heading"
          className="rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-5"
        >
          <h2
            id="connect-blob-heading"
            className="text-base font-semibold text-[var(--foreground)]"
          >
            Connect a Vercel Blob Store
          </h2>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Your store token is verified on the server using{" "}
            <code className="font-mono-code">@vercel/blob</code> and encrypted
            inside your HttpOnly session cookie. For persistent multi-session
            setup, configure <code className="font-mono-code">BLOB_READ_WRITE_TOKEN</code>{" "}
            or <code className="font-mono-code">BLOB_STORE_CONFIG</code> in
            server environment variables.
          </p>

          <form
            onSubmit={handleAddStore}
            className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            <div>
              <label
                htmlFor="blob-store-name"
                className="block text-xs font-medium text-[var(--foreground)]"
              >
                Store Name
              </label>
              <input
                id="blob-store-name"
                type="text"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                placeholder="e.g. Production Media Store"
                className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] px-3 text-sm text-[var(--foreground)]"
              />
            </div>

            <div>
              <label
                htmlFor="blob-store-token"
                className="block text-xs font-medium text-[var(--foreground)]"
              >
                Blob Read/Write Token
              </label>
              <input
                id="blob-store-token"
                type="password"
                autoComplete="off"
                value={storeToken}
                onChange={(e) => setStoreToken(e.target.value)}
                placeholder="vercel_blob_rw_..."
                className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] px-3 text-sm text-[var(--foreground)]"
              />
            </div>

            <div>
              <label
                htmlFor="blob-store-project"
                className="block text-xs font-medium text-[var(--foreground)]"
              >
                Linked Project (optional)
              </label>
              <input
                id="blob-store-project"
                type="text"
                value={storeProject}
                onChange={(e) => setStoreProject(e.target.value)}
                placeholder="e.g. my-nextjs-app"
                className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] px-3 text-sm text-[var(--foreground)]"
              />
            </div>

            <div>
              <label
                htmlFor="blob-store-region"
                className="block text-xs font-medium text-[var(--foreground)]"
              >
                Region (optional)
              </label>
              <input
                id="blob-store-region"
                type="text"
                value={storeRegion}
                onChange={(e) => setStoreRegion(e.target.value)}
                placeholder="e.g. iad1"
                className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] px-3 text-sm text-[var(--foreground)]"
              />
            </div>

            {formError ? (
              <div
                role="alert"
                className="rounded-[10px] border border-[var(--danger)]/35 bg-[var(--danger-bg)] px-3 py-2 text-xs text-[var(--danger-text)] sm:col-span-2"
              >
                {formError}
              </div>
            ) : null}

            <div className="flex justify-end gap-2 sm:col-span-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="min-h-[44px] rounded-[10px] border border-[var(--border)] px-4 text-xs font-medium text-[var(--foreground)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={formSaving}
                className="min-h-[44px] rounded-[10px] bg-[var(--primary-fill)] px-5 text-xs font-medium text-white hover:bg-[var(--primary-hover)] disabled:opacity-60"
              >
                {formSaving ? "Verifying & Scanning..." : "Connect & Scan"}
              </button>
            </div>
          </form>
        </section>
      ) : null}

      {error ? <ErrorStateCard message={error} onRetry={loadStorage} /> : null}

      {loading && !storage ? (
        <LoadingDashboardSkeleton label="Loading Blob storage overview..." />
      ) : storage && !storage.configured ? (
        <EmptyStateCard
          title="No Blob Store connected yet"
          description="Connect a Vercel Blob Store token above or configure BLOB_READ_WRITE_TOKEN in your server environment variables to scan inventory."
          actionLabel="Connect Blob Store"
          onAction={() => setShowAddForm(true)}
        />
      ) : storage ? (
        <>
          {/* Storage Overview KPIs */}
          <section
            aria-label="Blob storage summary"
            className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 xl:grid-cols-4"
          >
            <article className="rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-5">
              <p className="text-xs font-medium text-[var(--muted)]">
                Connected Blob Stores
              </p>
              <p className="mt-2 text-[28px] font-semibold leading-none text-[var(--foreground)] tabular-nums">
                {storage.totalStores}
              </p>
            </article>

            <article className="rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-5">
              <p className="text-xs font-medium text-[var(--muted)]">
                Blob Files Scanned
              </p>
              <p className="mt-2 text-[28px] font-semibold leading-none text-[var(--foreground)] tabular-nums">
                {storage.totalFiles !== null ? storage.totalFiles : "Pending"}
              </p>
            </article>

            <article className="rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-5">
              <p className="text-xs font-medium text-[var(--muted)]">
                Current Blob Inventory
              </p>
              <p className="mt-2 text-[26px] font-semibold leading-none text-[var(--foreground)] tabular-nums">
                {storage.totalBytes !== null
                  ? formatBytes(storage.totalBytes)
                  : "Not scanned"}
              </p>
            </article>

            <article className="rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-5">
              <p className="text-xs font-medium text-[var(--muted)]">
                Largest Store
              </p>
              <p className="mt-2 truncate text-base font-semibold text-[var(--foreground)]">
                {storage.largestStore ? storage.largestStore.name : "Pending scan"}
              </p>
              {storage.largestStore ? (
                <p className="mt-1 text-xs text-[var(--muted)] tabular-nums">
                  {formatBytes(storage.largestStore.totalBytes)}
                </p>
              ) : null}
            </article>
          </section>

          {/* Per-store table */}
          <section className="rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[var(--foreground)]">
                Configured Stores
              </h2>
              {storage.lastScannedAt ? (
                <span
                  title={formatDateTimeWithZone(storage.lastScannedAt)}
                  className="text-xs text-[var(--muted)]"
                >
                  Last scanned {formatRelativeTime(storage.lastScannedAt)}
                </span>
              ) : null}
            </div>

            <div className="mt-4 hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                    <th className="py-2.5 pr-4 font-medium">Store</th>
                    <th className="py-2.5 pr-4 font-medium">Project</th>
                    <th className="py-2.5 pr-4 font-medium">Region</th>
                    <th className="py-2.5 pr-4 font-medium">Blobs</th>
                    <th className="py-2.5 pr-4 font-medium">Total Size</th>
                    <th className="py-2.5 pr-4 font-medium">Status</th>
                    <th className="py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {storage.stores.map((store) => (
                    <tr key={store.id}>
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-[var(--foreground)]">
                          {store.name}
                        </p>
                        <p className="font-mono-code text-[11px] text-[var(--muted)]">
                          {store.id}
                        </p>
                      </td>
                      <td className="py-3 pr-4 text-[var(--muted)]">
                        {store.projectName ?? "Unassigned"}
                      </td>
                      <td className="py-3 pr-4 font-mono-code text-[var(--muted)]">
                        {store.region ?? "Default"}
                      </td>
                      <td className="py-3 pr-4 text-[var(--foreground)] tabular-nums">
                        {store.blobCount ?? "Not scanned"}
                        {store.truncated ? "+" : ""}
                      </td>
                      <td className="py-3 pr-4 font-semibold text-[var(--foreground)] tabular-nums">
                        {store.totalBytes !== null
                          ? formatBytes(store.totalBytes)
                          : "Not scanned"}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium ${
                            store.status === "connected"
                              ? "bg-[var(--success-bg)] text-[var(--success-text)]"
                              : store.status === "error"
                                ? "bg-[var(--danger-bg)] text-[var(--danger-text)]"
                                : "bg-[var(--surface-muted)] text-[var(--muted)]"
                          }`}
                        >
                          {store.status === "connected"
                            ? "Scanned"
                            : store.status === "error"
                              ? "Error"
                              : "Idle"}
                        </span>
                        {store.error ? (
                          <p className="mt-1 text-[11px] text-[var(--danger-text)]">
                            {store.error}
                          </p>
                        ) : null}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          {store.source === "vercel_api" ? (
                            <button
                              type="button"
                              onClick={() => {
                                setStoreName(store.name);
                                setStoreProject(store.projectName ?? "");
                                setStoreRegion(store.region ?? "");
                                setShowAddForm(true);
                              }}
                              className="min-h-[34px] rounded-[8px] border border-[var(--border)] px-2.5 font-medium text-[var(--primary-soft-text)] hover:bg-[var(--primary-soft)]"
                            >
                              Connect RW Token
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleScan(store.id)}
                              disabled={scanning}
                              className="min-h-[34px] rounded-[8px] border border-[var(--border)] px-2.5 font-medium text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
                            >
                              Scan
                            </button>
                          )}
                          {store.source === "session" ? (
                            <button
                              type="button"
                              onClick={() => handleRemoveStore(store.id)}
                              className="min-h-[34px] rounded-[8px] border border-[var(--danger)]/35 px-2.5 font-medium text-[var(--danger-text)] hover:bg-[var(--danger-bg)]"
                            >
                              Remove
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 space-y-3 md:hidden">
              {storage.stores.map((store) => (
                <article
                  key={store.id}
                  className="rounded-[14px] border border-[var(--border)] bg-[var(--surface-muted)]/60 p-4 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-[var(--foreground)]">
                        {store.name}
                      </p>
                      <p className="font-mono-code text-[11px] text-[var(--muted)]">
                        {store.projectName ?? "Unassigned"} ·{" "}
                        {store.region ?? "Default"}
                      </p>
                    </div>
                    <span className="font-semibold text-[var(--foreground)] tabular-nums">
                      {store.totalBytes !== null
                        ? formatBytes(store.totalBytes)
                        : "Pending"}
                    </span>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="text-[var(--muted)]">
                      {store.blobCount ?? 0} files
                    </span>
                    <div className="flex gap-2">
                      {store.source === "vercel_api" ? (
                        <button
                          type="button"
                          onClick={() => {
                            setStoreName(store.name);
                            setStoreProject(store.projectName ?? "");
                            setStoreRegion(store.region ?? "");
                            setShowAddForm(true);
                          }}
                          className="min-h-[40px] rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 font-medium text-[var(--primary-soft-text)]"
                        >
                          Connect Token
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleScan(store.id)}
                          disabled={scanning}
                          className="min-h-[40px] rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 font-medium text-[var(--foreground)]"
                        >
                          Scan
                        </button>
                      )}
                      {store.source === "session" ? (
                        <button
                          type="button"
                          onClick={() => handleRemoveStore(store.id)}
                          className="min-h-[40px] rounded-[10px] border border-[var(--danger)]/35 px-3 font-medium text-[var(--danger-text)]"
                        >
                          Remove
                        </button>
                      ) : null}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Blob Inventory List */}
          <section className="rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-[var(--foreground)]">
                  Blob Inventory
                </h2>
                <p className="mt-0.5 text-xs text-[var(--muted)]">
                  Cached file list from the latest manual scan
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <label htmlFor="blob-prefix-filter" className="sr-only">
                  Filter blobs by pathname
                </label>
                <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
                <input
                  id="blob-prefix-filter"
                  type="search"
                  value={prefixSearch}
                  onChange={(e) => setPrefixSearch(e.target.value)}
                  placeholder="Filter pathname prefix..."
                  className="min-h-[44px] w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] pl-9 pr-3 text-xs text-[var(--foreground)]"
                />
              </div>
            </div>

            {storage.items.length === 0 ? (
              <p className="mt-4 text-xs text-[var(--muted)]">
                {storage.lastScannedAt
                  ? "No blobs matched the current filter."
                  : "Click Scan All Stores above to list blobs and calculate exact inventory size."}
              </p>
            ) : (
              <div className="mt-4 divide-y divide-[var(--border)] text-xs">
                {storage.items.slice(0, 100).map((item) => (
                  <div
                    key={`${item.storeId}:${item.pathname}`}
                    className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-mono-code font-medium text-[var(--foreground)]">
                        {item.pathname}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                        {item.storeName} ·{" "}
                        {formatRelativeTime(item.uploadedAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-semibold text-[var(--foreground)] tabular-nums">
                        {formatBytes(item.size)}
                      </span>
                      {item.url ? (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[36px] items-center gap-1 text-[var(--primary-soft-text)] hover:underline"
                        >
                          <span>View</span>
                          <ExternalLinkIcon className="h-3.5 w-3.5" />
                        </a>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
