"use client";

import { useState } from "react";
import { RefreshIcon } from "@/components/icons";
import { useApp } from "@/components/providers/app-provider";
import type { ConnectionHealth } from "@/lib/types";

const VERCEL_REST_ENDPOINTS = [
  {
    endpoint: "GET /v2/user",
    purpose: "Authenticate session and display account profile/avatar",
  },
  {
    endpoint: "GET /v2/teams",
    purpose: "List accessible team workspaces for the team selector",
  },
  {
    endpoint: "GET /v9/projects",
    purpose: "Fetch projects, frameworks, production domains, and latest builds",
  },
  {
    endpoint: "GET /v9/projects/{idOrName}",
    purpose: "Inspect build command, output directory, and Node version",
  },
  {
    endpoint: "GET /v9/projects/{idOrName}/domains",
    purpose: "Verify attached production/preview domains",
  },
  {
    endpoint: "GET /v6/deployments",
    purpose: "Monitor deployment states (READY, BUILDING, ERROR, CANCELED)",
  },
  {
    endpoint: "GET /v13/deployments/{idOrUrl}",
    purpose: "Inspect single deployment regions, aliases, and error details",
  },
  {
    endpoint: "GET /v2/deployments/{idOrUrl}/events",
    purpose: "Stream build output logs inside the deployment detail modal",
  },
  {
    endpoint: "GET /v1/billing/charges",
    purpose: "Retrieve FOCUS v1.3 billing usage for Team/Org scopes",
  },
];

const GITHUB_REST_ENDPOINTS = [
  {
    endpoint: "GET /user or /users/{username}",
    purpose: "Verify GitHub profile, repo counters, and avatar",
  },
  {
    endpoint: "GET /user/repos or /users/{username}/repos",
    purpose: "List active repositories, languages, branches, and push times",
  },
  {
    endpoint: "GET /repos/{owner}/{repo}/commits",
    purpose: "Inspect per-project git commit logs and SHAs",
  },
  {
    endpoint: "GET /users/{username}/events",
    purpose: "Track daily push activity for coding progress trends",
  },
];

export default function SettingsPage() {
  const {
    theme,
    toggleTheme,
    session,
    teams,
    selectedTeamId,
    setSelectedTeamId,
    openLoginModal,
    logout,
    setConnectionHealth,
  } = useApp();

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<ConnectionHealth | null>(null);

  async function handleTestConnection() {
    setTesting(true);
    try {
      const res = await fetch("/api/vercel/connection", { cache: "no-store" });
      const payload = (await res.json()) as { health?: ConnectionHealth };
      if (payload.health) {
        setTestResult(payload.health);
        setConnectionHealth(payload.health);
      }
    } catch {
      setTestResult({
        state: "error",
        message: "Failed to reach /api/vercel/connection",
        checkedAt: new Date().toISOString(),
      });
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight text-[var(--foreground)] sm:text-[26px]">
          Settings
        </h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Manage authentication, team scope, appearance, and Vercel REST API
          configuration.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Account & API Connection */}
        <section className="rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-6">
          <h2 className="text-base font-semibold text-[var(--foreground)]">
            Account &amp; API Connection
          </h2>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Tokens are never stored in browser storage or client bundles.
          </p>

          {session.authenticated && session.user ? (
            <div className="mt-4 space-y-4">
              <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface-muted)] p-4 text-xs">
                <p className="font-semibold text-[var(--foreground)]">
                  Signed in as {session.user.name || session.user.username}
                </p>
                <p className="mt-0.5 text-[var(--muted)]">
                  @{session.user.username}
                  {session.user.email ? ` · ${session.user.email}` : ""}
                </p>
                <p className="mt-2 text-[var(--muted)]">
                  Session mode:{" "}
                  <strong className="text-[var(--foreground)]">
                    {session.authMode === "server"
                      ? "Server VERCEL_ACCESS_TOKEN"
                      : "Encrypted HttpOnly Token"}
                  </strong>
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleTestConnection}
                  disabled={testing}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
                >
                  <RefreshIcon className="h-4 w-4" />
                  <span>{testing ? "Testing..." : "Test API Connection"}</span>
                </button>

                <button
                  type="button"
                  onClick={openLoginModal}
                  className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
                >
                  Switch Account / Token
                </button>

                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[var(--danger)]/35 bg-[var(--danger-bg)] px-4 text-xs font-medium text-[var(--danger-text)]"
                >
                  Sign Out
                </button>
              </div>

              {testResult ? (
                <div
                  className={`rounded-[10px] border px-3.5 py-2.5 text-xs ${
                    testResult.state === "connected"
                      ? "border-[var(--success)]/35 bg-[var(--success-bg)] text-[var(--success-text)]"
                      : "border-[var(--danger)]/35 bg-[var(--danger-bg)] text-[var(--danger-text)]"
                  }`}
                >
                  {testResult.message}
                </div>
              ) : null}
            </div>
          ) : (
            <div className="mt-4">
              <p className="text-xs text-[var(--muted)]">
                You are currently signed out. Click Sign In to connect your
                Vercel account.
              </p>
              <button
                type="button"
                onClick={openLoginModal}
                className="mt-3 inline-flex min-h-[44px] items-center rounded-[10px] bg-[var(--primary-fill)] px-4 text-xs font-medium text-white hover:bg-[var(--primary-hover)]"
              >
                Sign In to Vercel
              </button>
            </div>
          )}
        </section>

        {/* Preferences */}
        <section className="rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-6">
          <h2 className="text-base font-semibold text-[var(--foreground)]">
            Display &amp; Scope Preferences
          </h2>

          <div className="mt-4 space-y-4">
            <div className="flex items-center justify-between gap-4 rounded-[12px] border border-[var(--border)] bg-[var(--surface-muted)] p-4">
              <div>
                <p className="text-sm font-medium text-[var(--foreground)]">
                  Theme Mode
                </p>
                <p className="text-xs text-[var(--muted)]">
                  Current: {theme === "dark" ? "Dark slate & soft blue" : "Light white & soft blue"}
                </p>
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                className="min-h-[44px] rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--border)]/30"
              >
                Switch to {theme === "dark" ? "Light" : "Dark"}
              </button>
            </div>

            {session.authenticated ? (
              <div>
                <label
                  htmlFor="settings-team-select"
                  className="block text-xs font-medium text-[var(--foreground)]"
                >
                  Active Account / Team Scope
                </label>
                <select
                  id="settings-team-select"
                  value={selectedTeamId}
                  onChange={(e) => setSelectedTeamId(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] px-3 text-sm text-[var(--foreground)]"
                >
                  <option value="personal">Personal Account</option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.slug})
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
          </div>
        </section>

        {/* Vercel REST API Endpoints & Env Variables Reference */}
        <section className="rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-12">
          <h2 className="text-base font-semibold text-[var(--foreground)]">
            Vercel REST API Endpoints &amp; Deployment Variables
          </h2>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Endpoints from{" "}
            <a
              href="https://vercel.com/docs/rest-api"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[var(--primary-soft-text)] hover:underline"
            >
              vercel.com/docs/rest-api
            </a>{" "}
            used by this control center to monitor active apps, deployments, and
            usage.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {VERCEL_REST_ENDPOINTS.map((item) => (
              <div
                key={item.endpoint}
                className="rounded-[12px] border border-[var(--border)] bg-[var(--surface-muted)] p-3.5 text-xs"
              >
                <p className="font-mono-code font-semibold text-[var(--primary-soft-text)]">
                  {item.endpoint}
                </p>
                <p className="mt-1 text-[var(--muted)]">{item.purpose}</p>
              </div>
            ))}
          </div>

          <div className="mt-5 rounded-[12px] border border-[var(--border)] bg-[var(--surface-muted)] p-4 text-xs">
            <h3 className="font-semibold text-[var(--foreground)]">
              GitHub REST API Endpoints (apiVersion: 2026-03-10)
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
              {GITHUB_REST_ENDPOINTS.map((item) => (
                <div
                  key={item.endpoint}
                  className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-3"
                >
                  <p className="font-mono-code font-semibold text-[var(--primary-soft-text)]">
                    {item.endpoint}
                  </p>
                  <p className="mt-1 text-[var(--muted)]">{item.purpose}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 rounded-[12px] border border-[var(--border)] bg-[var(--surface-muted)] p-4 text-xs">
            <h3 className="font-semibold text-[var(--foreground)]">
              Recommended Server Environment Variables
            </h3>
            <ul className="mt-2 grid grid-cols-1 gap-1.5 font-mono-code text-[11px] text-[var(--muted)] sm:grid-cols-2">
              <li>VERCEL_ACCESS_TOKEN = Vercel Personal/Team token</li>
              <li>DASHBOARD_LOGIN_PASSWORD = Protects Profile login</li>
              <li>SESSION_SECRET = 32+ char hex secret (AES-256-GCM)</li>
              <li>BLOB_READ_WRITE_TOKEN = Optional Vercel Blob store token</li>
              <li>GITHUB_USERNAME = Optional GitHub handle (public repos)</li>
              <li>GITHUB_TOKEN = Optional GitHub PAT (private repos + 5k/hr)</li>
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
