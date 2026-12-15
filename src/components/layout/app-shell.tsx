"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { LoginModal } from "@/components/auth/login-modal";
import { ProfileControl } from "@/components/auth/profile-control";
import {
  BrandMark,
  CloseIcon,
  MenuIcon,
  MoonIcon,
  NavDeploymentsIcon,
  NavGitHubIcon,
  NavOverviewIcon,
  NavProjectsIcon,
  NavSettingsIcon,
  NavStorageIcon,
  RefreshIcon,
  SearchIcon,
  SunIcon,
} from "@/components/icons";
import { useApp } from "@/components/providers/app-provider";
import { cn } from "@/lib/format";

const TOP_NAV_ITEMS = [
  { href: "/", label: "Overview", icon: NavOverviewIcon },
  { href: "/projects", label: "Projects", icon: NavProjectsIcon },
  { href: "/deployments", label: "Deployments", icon: NavDeploymentsIcon },
  { href: "/github", label: "GitHub", icon: NavGitHubIcon },
  { href: "/storage", label: "Storage", icon: NavStorageIcon },
  { href: "/settings", label: "Settings", icon: NavSettingsIcon },
];

const MOBILE_BOTTOM_ITEMS = [
  { href: "/", label: "Overview", icon: NavOverviewIcon },
  { href: "/projects", label: "Projects", icon: NavProjectsIcon },
  { href: "/github", label: "GitHub", icon: NavGitHubIcon },
  { href: "/deployments", label: "Deploys", icon: NavDeploymentsIcon },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    theme,
    toggleTheme,
    session,
    connection,
    teams,
    selectedTeamId,
    setSelectedTeamId,
    globalSearch,
    setGlobalSearch,
    triggerRefresh,
  } = useApp();

  const [drawerPathname, setDrawerPathname] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const mobileDrawerOpen = drawerPathname === pathname;
  const mobileMenuButtonRef = useRef<HTMLButtonElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDrawerPathname(null);
        mobileMenuButtonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileDrawerOpen]);

  const isRouteActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const connectionDot = {
    connected: "bg-[var(--success)]",
    disconnected: "bg-[var(--muted)]",
    unauthorized: "bg-[var(--danger)]",
    rate_limited: "bg-[var(--warning)]",
    error: "bg-[var(--danger)]",
  }[connection.state];

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pathname !== "/projects") {
      router.push("/projects");
    }
  }

  return (
    <div className="flex min-h-screen w-full flex-col bg-[var(--background)] text-[var(--foreground)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[var(--primary-fill)] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>

      {/* Top Horizontal Navigation Bar (Zentra Style) */}
      <header className="sticky top-0 z-30 w-full border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-sm">
        <div className="flex min-h-[68px] w-full items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          {/* Brand Left */}
          <div className="flex items-center gap-3">
            <button
              ref={mobileMenuButtonRef}
              type="button"
              onClick={() => setDrawerPathname(pathname)}
              aria-label="Open navigation menu"
              aria-expanded={mobileDrawerOpen}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--foreground)] md:hidden"
            >
              <MenuIcon className="h-5 w-5" />
            </button>

            <Link
              href="/"
              className="flex items-center gap-2.5 rounded-xl"
              aria-label="My AhDev App Dashboard Home"
            >
              <BrandMark className="h-8 w-8 shrink-0" />
              <span className="text-base font-semibold tracking-tight text-[var(--foreground)]">
                My AhDev App
              </span>
            </Link>
          </div>

          {/* Centered Horizontal Pill Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 md:flex"
          >
            {TOP_NAV_ITEMS.map((item) => {
              const active = isRouteActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-[40px] items-center rounded-full px-4 text-[13px] font-medium transition-colors",
                    active
                      ? "bg-[#18181B] text-white dark:bg-[#F4F4F5] dark:text-[#18181B]"
                      : "text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right Circular Controls & Profile */}
          <div className="flex items-center gap-2">
            {session.authenticated ? (
              <>
                {searchOpen ? (
                  <form
                    onSubmit={handleSearchSubmit}
                    className="relative hidden sm:block"
                  >
                    <label htmlFor="global-project-search" className="sr-only">
                      Search projects or repositories
                    </label>
                    <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
                    <input
                      ref={searchInputRef}
                      id="global-project-search"
                      type="search"
                      value={globalSearch}
                      onChange={(e) => setGlobalSearch(e.target.value)}
                      onBlur={() => {
                        if (!globalSearch) setSearchOpen(false);
                      }}
                      placeholder="Search projects..."
                      className="min-h-[40px] w-44 rounded-full border border-[var(--border)] bg-[var(--surface-muted)] pl-9 pr-3 text-xs text-[var(--foreground)] placeholder:text-[var(--muted)] lg:w-52"
                    />
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchOpen(true);
                      setTimeout(() => searchInputRef.current?.focus(), 20);
                    }}
                    aria-label="Search projects"
                    title="Search projects"
                    className="hidden h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--foreground)] transition-colors hover:bg-[var(--border)]/40 sm:flex"
                  >
                    <SearchIcon className="h-4 w-4" />
                  </button>
                )}

                {teams.length > 0 ? (
                  <div className="hidden xl:block">
                    <label htmlFor="header-team-select" className="sr-only">
                      Select Vercel account or team
                    </label>
                    <select
                      id="header-team-select"
                      value={selectedTeamId}
                      onChange={(e) => setSelectedTeamId(e.target.value)}
                      className="min-h-[40px] max-w-[165px] rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 text-xs font-medium text-[var(--foreground)]"
                    >
                      <option value="personal">Personal</option>
                      {teams.map((team) => (
                        <option key={team.id} value={team.id}>
                          {team.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}

                <button
                  type="button"
                  onClick={triggerRefresh}
                  aria-label="Refresh Vercel and GitHub data"
                  title="Refresh data"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--foreground)] transition-colors hover:bg-[var(--border)]/40"
                >
                  <RefreshIcon className="h-4 w-4" />
                </button>
              </>
            ) : (
              <span
                title={connection.message}
                className="hidden items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1.5 text-xs font-medium text-[var(--muted)] sm:inline-flex"
              >
                <span
                  aria-hidden="true"
                  className={cn("h-2 w-2 rounded-full", connectionDot)}
                />
                <span>Signed out</span>
              </span>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === "dark"
                  ? "Switch to light theme"
                  : "Switch to dark theme"
              }
              title={
                theme === "dark"
                  ? "Switch to light theme"
                  : "Switch to dark theme"
              }
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--foreground)] transition-colors hover:bg-[var(--border)]/40"
            >
              {theme === "dark" ? (
                <SunIcon className="h-4 w-4" />
              ) : (
                <MoonIcon className="h-4 w-4" />
              )}
            </button>

            <ProfileControl />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        id="main-content"
        className="w-full flex-1 px-4 py-6 sm:px-6 lg:px-8"
      >
        {children}
      </main>

      {/* Footer (Minimal Split Horizontal Style) */}
      <footer className="border-t border-[var(--border)] bg-[var(--surface)] px-4 py-6 pb-24 text-[13px] text-[var(--muted)] sm:px-6 lg:px-8 md:pb-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 md:flex-row">
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <span>© 2026 Made by ahdev02</span>
            <Link
              href="/"
              className="transition-colors hover:text-[var(--foreground)]"
            >
              Overview
            </Link>
            <Link
              href="/projects"
              className="transition-colors hover:text-[var(--foreground)]"
            >
              Projects
            </Link>
            <Link
              href="/github"
              className="transition-colors hover:text-[var(--foreground)]"
            >
              GitHub
            </Link>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <Link
              href="/deployments"
              className="transition-colors hover:text-[var(--foreground)]"
            >
              Deployments
            </Link>
            <Link
              href="/storage"
              className="transition-colors hover:text-[var(--foreground)]"
            >
              Storage
            </Link>
            <Link
              href="/settings"
              className="transition-colors hover:text-[var(--foreground)]"
            >
              Settings
            </Link>
            <a
              href="https://vercel.com/docs/rest-api"
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-[var(--foreground)]"
            >
              Vercel API
            </a>
            <a
              href="https://docs.github.com/en/rest?apiVersion=2026-03-10"
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-[var(--foreground)]"
            >
              GitHub API
            </a>
          </div>
        </div>
      </footer>

      {/* Mobile Navigation Drawer */}
      {mobileDrawerOpen ? (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation drawer"
        >
          <div
            className="fixed inset-0 bg-[#18181B]/50"
            onClick={() => setDrawerPathname(null)}
          />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-[var(--surface)] p-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <div className="flex items-center gap-2.5">
                <BrandMark className="h-7 w-7" />
                <span className="text-sm font-semibold">
                  My AhDev App Dashboard
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerPathname(null)}
                aria-label="Close navigation menu"
                className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--surface-muted)]"
              >
                <CloseIcon className="h-5 w-5" />
              </button>
            </div>

            <nav className="mt-4 flex-1">
              <ul className="space-y-1">
                {TOP_NAV_ITEMS.map((item) => {
                  const active = isRouteActive(item.href);
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        onClick={() => setDrawerPathname(null)}
                        className={cn(
                          "flex min-h-[44px] items-center gap-3 rounded-full px-4 text-sm",
                          active
                            ? "bg-[#18181B] font-semibold text-white dark:bg-[#F4F4F5] dark:text-[#18181B]"
                            : "font-medium text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
                        )}
                      >
                        <Icon className="h-4 w-4" />
                        <span>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </div>
        </div>
      ) : null}

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed right-0 bottom-0 left-0 z-30 border-t border-[var(--border)] bg-[var(--surface)]/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm md:hidden"
      >
        <ul className="grid grid-cols-4 gap-1 py-1">
          {MOBILE_BOTTOM_ITEMS.map((item) => {
            const active = isRouteActive(item.href);
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium",
                    active
                      ? "bg-[#18181B] font-semibold text-white dark:bg-[#F4F4F5] dark:text-[#18181B]"
                      : "text-[var(--muted)]"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <LoginModal />
    </div>
  );
}
