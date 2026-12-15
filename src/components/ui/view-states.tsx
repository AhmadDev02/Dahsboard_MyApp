"use client";

import { LockIcon, ProfileIcon, RefreshIcon } from "@/components/icons";
import { useApp } from "@/components/providers/app-provider";

interface SignInRequiredPanelProps {
  sectionTitle: string;
}

const API_ENDPOINTS_PREVIEW = [
  { method: "GET", path: "/v2/user", purpose: "Verify Vercel account & avatar" },
  { method: "GET", path: "/v9/projects", purpose: "Fetch active Vercel projects" },
  { method: "GET", path: "/v6/deployments", purpose: "Track build status & trend" },
  { method: "GET", path: "/v1/storage/stores", purpose: "Detect Vercel Blob stores" },
  { method: "GET", path: "github /user/repos", purpose: "Active GitHub repositories" },
  { method: "GET", path: "github /commits", purpose: "Git logs & coding progress" },
];

export function SignInRequiredPanel({
  sectionTitle,
}: SignInRequiredPanelProps) {
  const { openLoginModal } = useApp();

  return (
    <section
      aria-labelledby="auth-gate-heading"
      className="w-full rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 lg:p-10"
    >
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-[10px] border border-[var(--primary)]/25 bg-[var(--primary-soft)] px-3 py-1.5 text-xs font-medium text-[var(--primary-soft-text)]">
            <LockIcon className="h-4 w-4" />
            <span>Authentication Required</span>
          </div>

          <h1
            id="auth-gate-heading"
            className="mt-4 text-2xl font-semibold tracking-tight text-[var(--foreground)] sm:text-[30px]"
          >
            Sign in to load {sectionTitle}
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-[var(--muted)]">
            My AhDev App Dashboard does not fetch account data or render
            placeholder figures until you sign in. Click the profile Sign In
            button in the top-right header, or sign in below, to start querying
            your Vercel and GitHub REST API data through server-only route
            handlers.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={openLoginModal}
              className="inline-flex min-h-[44px] items-center gap-2.5 rounded-[12px] bg-[var(--primary-fill)] px-5 text-sm font-medium text-white transition-colors hover:bg-[var(--primary-hover)]"
            >
              <ProfileIcon className="h-4 w-4" />
              <span>Sign in from Profile</span>
            </button>
            <a
              href="https://vercel.com/account/tokens"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              Create Vercel Token
            </a>
          </div>
        </div>

        <div className="w-full rounded-[16px] border border-[var(--border)] bg-[var(--surface-muted)] p-4 sm:p-5 lg:col-span-5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
            Vercel &amp; GitHub APIs Queried After Login
          </h2>
          <ul className="mt-3 space-y-2">
            {API_ENDPOINTS_PREVIEW.map((ep) => (
              <li
                key={ep.path}
                className="flex items-start justify-between gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-mono-code font-semibold text-[var(--primary-soft-text)]">
                    {ep.method}
                  </span>{" "}
                  <span className="font-mono-code text-[var(--foreground)]">
                    {ep.path}
                  </span>
                </div>
                <span className="shrink-0 text-right text-[var(--muted)]">
                  {ep.purpose}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

export function LoadingDashboardSkeleton({
  label = "Loading Vercel account data...",
}: {
  label?: string;
}) {
  return (
    <div role="status" aria-live="polite" className="space-y-5">
      <span className="sr-only">{label}</span>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((idx) => (
          <div
            key={idx}
            className="h-32 animate-pulse rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-5"
          >
            <div className="h-3.5 w-24 rounded bg-[var(--surface-muted)]" />
            <div className="mt-4 h-7 w-16 rounded bg-[var(--surface-muted)]" />
            <div className="mt-3 h-3 w-36 rounded bg-[var(--surface-muted)]" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="h-72 animate-pulse rounded-[16px] border border-[var(--border)] bg-[var(--surface)] lg:col-span-8" />
        <div className="h-72 animate-pulse rounded-[16px] border border-[var(--border)] bg-[var(--surface)] lg:col-span-4" />
      </div>
    </div>
  );
}

export function ErrorStateCard({
  title = "Unable to load Vercel data",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-[16px] border border-[var(--danger)]/35 bg-[var(--surface)] p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-[var(--danger-text)]">
            {title}
          </h2>
          <p className="mt-1 text-sm text-[var(--muted)]">{message}</p>
        </div>
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] px-4 text-sm font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--border)]/40"
          >
            <RefreshIcon className="h-4 w-4" />
            <span>Retry</span>
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function EmptyStateCard({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-[16px] border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center">
      <h3 className="text-base font-semibold text-[var(--foreground)]">
        {title}
      </h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--muted)]">
        {description}
      </p>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex min-h-[44px] items-center rounded-[10px] bg-[var(--primary-fill)] px-4 text-sm font-medium text-white transition-colors hover:bg-[var(--primary-hover)]"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export function PartialWarningBanner({
  warnings,
}: {
  warnings: string[];
}) {
  if (warnings.length === 0) return null;
  return (
    <div
      role="status"
      className="rounded-[12px] border border-[var(--warning)]/40 bg-[var(--warning-bg)] px-4 py-3 text-xs text-[var(--warning-text)]"
    >
      <p className="font-semibold">
        Some data could not be loaded. Other sections are still available.
      </p>
      <ul className="mt-1 list-disc pl-4">
        {warnings.map((w, idx) => (
          <li key={idx}>{w}</li>
        ))}
      </ul>
    </div>
  );
}
