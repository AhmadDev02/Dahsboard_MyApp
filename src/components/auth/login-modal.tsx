"use client";

import { useEffect, useRef, useState } from "react";
import { CloseIcon, LockIcon } from "@/components/icons";
import { useApp } from "@/components/providers/app-provider";
import type { AuthSession } from "@/lib/types";

export function LoginModal() {
  const { loginModalOpen } = useApp();
  if (!loginModalOpen) {
    return null;
  }
  return <LoginModalContent />;
}

function LoginModalContent() {
  const { closeLoginModal, completeLogin, session } = useApp();

  const canUseServerMode =
    session.hasServerToken && session.hasPasswordProtection;

  const [mode, setMode] = useState<"token" | "server">(
    canUseServerMode ? "server" : "token"
  );
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [teamId, setTeamId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const firstInputRef = useRef<HTMLInputElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const timer = setTimeout(() => {
      firstInputRef.current?.focus();
    }, 20);
    return () => {
      clearTimeout(timer);
      previousFocusRef.current?.focus();
      previousFocusRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeLoginModal();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeLoginModal]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (mode === "token" && !token.trim()) {
      setError("Enter a Vercel Personal Access Token to sign in.");
      return;
    }
    if (mode === "server" && !password) {
      setError("Enter your dashboard login password.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "server"
            ? { mode: "server", password, teamId: teamId.trim() || null }
            : { mode: "token", token: token.trim(), teamId: teamId.trim() || null }
        ),
      });

      const payload = (await response.json()) as AuthSession & {
        error?: string;
      };

      if (!response.ok) {
        setError(payload.error || "Sign in failed. Check your credentials.");
        return;
      }

      setToken("");
      setPassword("");
      completeLogin(payload);
    } catch {
      setError("Network error while verifying credentials.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090D16]/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          closeLoginModal();
        }
      }}
    >
      <div className="panel-elevated w-full max-w-md rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-6 text-[var(--foreground)]">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--primary-soft)] text-[var(--primary-soft-text)]">
              <LockIcon className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="login-dialog-title"
                className="text-lg font-semibold leading-tight"
              >
                Sign in to Vercel Control Center
              </h2>
              <p className="mt-0.5 text-xs text-[var(--muted)]">
                Credentials stay on the server in an encrypted HttpOnly session.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeLoginModal}
            aria-label="Close sign in dialog"
            className="flex h-11 w-11 items-center justify-center rounded-[10px] text-[var(--muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        {canUseServerMode ? (
          <div
            className="mt-5 grid grid-cols-2 gap-1.5 rounded-[12px] border border-[var(--border)] bg-[var(--surface-muted)] p-1"
            role="tablist"
            aria-label="Authentication method"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "server"}
              onClick={() => {
                setMode("server");
                setError(null);
              }}
              className={`min-h-[40px] rounded-[9px] px-3 text-xs font-medium transition-colors ${
                mode === "server"
                  ? "bg-[var(--surface)] text-[var(--foreground)] shadow-xs"
                  : "text-[var(--muted)] hover:text-[var(--foreground)]"
              }`}
            >
              Server Password
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "token"}
              onClick={() => {
                setMode("token");
                setError(null);
              }}
              className={`min-h-[40px] rounded-[9px] px-3 text-xs font-medium transition-colors ${
                mode === "token"
                  ? "bg-[var(--surface)] text-[var(--foreground)] shadow-xs"
                  : "text-[var(--muted)] hover:text-[var(--foreground)]"
              }`}
            >
              Vercel Access Token
            </button>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === "server" && canUseServerMode ? (
            <div>
              <label
                htmlFor="vcc-dashboard-password"
                className="block text-xs font-medium text-[var(--foreground)]"
              >
                Dashboard Password
              </label>
              <input
                ref={firstInputRef}
                id="vcc-dashboard-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter DASHBOARD_LOGIN_PASSWORD"
                className="mt-1.5 min-h-[44px] w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 text-sm text-[var(--foreground)] placeholder:text-[var(--muted)]"
              />
              <p className="mt-1.5 text-xs text-[var(--muted)]">
                Unlocks the server-side{" "}
                <code className="font-mono-code">VERCEL_ACCESS_TOKEN</code>{" "}
                without sending it to the browser.
              </p>
            </div>
          ) : (
            <div>
              <label
                htmlFor="vcc-vercel-token"
                className="block text-xs font-medium text-[var(--foreground)]"
              >
                Vercel Access Token
              </label>
              <input
                ref={firstInputRef}
                id="vcc-vercel-token"
                type="password"
                autoComplete="off"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste token from vercel.com/account/tokens"
                className="mt-1.5 min-h-[44px] w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 text-sm text-[var(--foreground)] placeholder:text-[var(--muted)]"
              />
              <p className="mt-1.5 text-xs text-[var(--muted)]">
                Verified via <code className="font-mono-code">/v2/user</code>{" "}
                and encrypted in an HttpOnly cookie. Never stored in{" "}
                <code className="font-mono-code">localStorage</code>.
              </p>
            </div>
          )}

          <div>
            <label
              htmlFor="vcc-team-id"
              className="block text-xs font-medium text-[var(--foreground)]"
            >
              Default Team ID (optional)
            </label>
            <input
              id="vcc-team-id"
              type="text"
              value={teamId}
              onChange={(e) => setTeamId(e.target.value)}
              placeholder="team_... (leave blank for personal account)"
              className="mt-1.5 min-h-[44px] w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 text-sm text-[var(--foreground)] placeholder:text-[var(--muted)]"
            />
          </div>

          {error ? (
            <div
              role="alert"
              className="rounded-[10px] border border-[var(--danger)]/35 bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--danger-text)]"
            >
              {error}
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={closeLoginModal}
              className="min-h-[44px] rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] rounded-[10px] bg-[var(--primary)] px-5 text-sm font-medium text-white transition-colors hover:bg-[var(--primary-hover)] disabled:opacity-60 dark:text-[#090D16]"
            >
              {submitting ? "Verifying..." : "Sign in & Load Data"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
