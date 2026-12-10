"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ProfileIcon } from "@/components/icons";
import { useApp } from "@/components/providers/app-provider";

export function ProfileControl() {
  const { session, sessionLoading, openLoginModal, logout } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, [menuOpen]);

  if (sessionLoading) {
    return (
      <div
        aria-label="Checking account session"
        className="h-11 w-28 animate-pulse rounded-[12px] border border-[var(--border)] bg-[var(--surface-muted)]"
      />
    );
  }

  if (!session.authenticated || !session.user) {
    return (
      <button
        ref={triggerRef}
        type="button"
        onClick={openLoginModal}
        aria-label="Profile sign in"
        className="inline-flex min-h-[44px] items-center gap-2.5 rounded-[12px] border border-[var(--primary)]/35 bg-[var(--primary-soft)] px-3.5 text-sm font-medium text-[var(--primary-soft-text)] transition-colors hover:border-[var(--primary)]"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--primary)] text-white dark:text-[#090D16]">
          <ProfileIcon className="h-4 w-4" />
        </span>
        <span>Sign In</span>
      </button>
    );
  }

  const initials = (session.user.name || session.user.username || "V")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setMenuOpen((o) => !o)}
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        aria-label={`Account menu for ${session.user.username}`}
        className="inline-flex min-h-[44px] items-center gap-2.5 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-left transition-colors hover:bg-[var(--surface-muted)]"
      >
        {session.user.avatar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={session.user.avatar}
            alt={`${session.user.username} avatar`}
            width={28}
            height={28}
            className="h-7 w-7 rounded-full border border-[var(--border)] object-cover"
          />
        ) : (
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--primary)] text-xs font-semibold text-white dark:text-[#090D16]">
            {initials}
          </span>
        )}
        <span className="hidden max-w-[130px] truncate text-xs font-medium text-[var(--foreground)] sm:inline">
          {session.user.name || session.user.username}
        </span>
      </button>

      {menuOpen ? (
        <div
          role="menu"
          className="panel-elevated absolute right-0 z-40 mt-2 w-64 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-2"
        >
          <div className="border-b border-[var(--border)] px-3 py-2.5">
            <p className="truncate text-sm font-semibold text-[var(--foreground)]">
              {session.user.name || session.user.username}
            </p>
            <p className="truncate text-xs text-[var(--muted)]">
              @{session.user.username}
              {session.user.email ? ` · ${session.user.email}` : ""}
            </p>
            <p className="mt-1.5 inline-flex rounded-md bg-[var(--primary-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--primary-soft-text)]">
              {session.authMode === "server"
                ? "Server Token Session"
                : "Personal Token Session"}
            </p>
          </div>

          <div className="mt-1.5 space-y-1">
            <Link
              href="/settings"
              role="menuitem"
              onClick={() => setMenuOpen(false)}
              className="flex min-h-[40px] items-center rounded-[10px] px-3 text-sm text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              Connection &amp; Settings
            </Link>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                openLoginModal();
              }}
              className="flex min-h-[40px] w-full items-center rounded-[10px] px-3 text-left text-sm text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              Switch Account / Token
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={async () => {
                setMenuOpen(false);
                await logout();
              }}
              className="flex min-h-[40px] w-full items-center rounded-[10px] px-3 text-left text-sm font-medium text-[var(--danger-text)] transition-colors hover:bg-[var(--danger-bg)]"
            >
              Sign Out
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
