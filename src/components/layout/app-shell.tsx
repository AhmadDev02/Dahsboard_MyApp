"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { LoginModal } from "@/components/auth/login-modal";
import { ProfileControl } from "@/components/auth/profile-control";
import {
  BrandMark,
  CloseIcon,
  CollapseIcon,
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

interface NavGroup {
  label: string;
  items: Array<{
    href: string;
    label: string;
    icon: typeof NavOverviewIcon;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Monitor",
    items: [
      { href: "/", label: "Overview", icon: NavOverviewIcon },
      { href: "/projects", label: "Projects", icon: NavProjectsIcon },
      { href: "/deployments", label: "Deployments", icon: NavDeploymentsIcon },
      { href: "/github", label: "GitHub", icon: NavGitHubIcon },
    ],
  },
  {
    label: "Resources",
    items: [
      { href: "/storage", label: "Storage", icon: NavStorageIcon },
      { href: "/settings", label: "Settings", icon: NavSettingsIcon },
    ],
  },
];

const MOBILE_BOTTOM_ITEMS = [
  { href: "/", label: "Overview", icon: NavOverviewIcon },
  { href: "/projects", label: "Projects", icon: NavProjectsIcon },
  { href: "/github", label: "GitHub", icon: NavGitHubIcon },
  { href: "/deployments", label: "Deploys", icon: NavDeploymentsIcon },
];

function getPageTitle(pathname: string): string {
  if (pathname === "/") return "Overview";
  if (pathname === "/projects") return "Projects";
  if (pathname.startsWith("/projects/")) return "Project Detail";
  if (pathname === "/deployments") return "Deployments";
  if (pathname === "/github") return "GitHub & Git Progress";
  if (pathname === "/storage") return "Storage";
  if (pathname === "/settings") return "Settings";
  return "My AhDev App Dashboard";
}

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

  const [collapsed, setCollapsed] = useState(false);
  const [drawerPathname, setDrawerPathname] = useState<string | null>(null);
  const mobileDrawerOpen = drawerPathname === pathname;
  const mobileMenuButtonRef = useRef<HTMLButtonElement | null>(null);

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

  const connectionBadge = {
    connected: {
      label: "Connected",
      classes:
        "bg-[var(--success-bg)] text-[var(--success-text)] border-[var(--success)]/30",
      dotClass: "bg-[var(--success)]",
    },
    disconnected: {
      label: "Signed out",
      classes:
        "bg-[var(--surface-muted)] text-[var(--muted)] border-[var(--border)]",
      dotClass: "bg-[var(--muted)]",
    },
    unauthorized: {
      label: "Unauthorized",
      classes:
        "bg-[var(--danger-bg)] text-[var(--danger-text)] border-[var(--danger)]/35",
      dotClass: "bg-[var(--danger)]",
    },
    rate_limited: {
      label: "Rate limited",
      classes:
        "bg-[var(--warning-bg)] text-[var(--warning-text)] border-[var(--warning)]/35",
      dotClass: "bg-[var(--warning)]",
    },
    error: {
      label: "API Error",
      classes:
        "bg-[var(--danger-bg)] text-[var(--danger-text)] border-[var(--danger)]/35",
      dotClass: "bg-[var(--danger)]",
    },
  }[connection.state];

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pathname !== "/projects") {
      router.push("/projects");
    }
  }

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[10px] focus:bg-[var(--primary)] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>

      <div className="flex min-h-screen w-full bg-[var(--background)]">
          {/* Desktop / Tablet Sidebar: Reference Image 1 Emerald Navigation */}
          <aside
            aria-label="Primary navigation"
            className={cn(
              "hidden border-r border-[var(--sidebar-border)] bg-[var(--sidebar-bg)] text-[var(--sidebar-fg)] transition-[width] duration-200 md:sticky md:top-0 md:flex md:h-screen md:shrink-0 md:flex-col md:overflow-y-auto",
              collapsed ? "w-[74px]" : "w-[248px]"
            )}
          >
            <div
              className={cn(
                "flex h-16 items-center border-b border-[var(--sidebar-border)] px-4",
                collapsed ? "justify-center" : "justify-between"
              )}
            >
              <Link
                href="/"
                className="flex items-center gap-2.5 overflow-hidden rounded-[10px]"
                aria-label="My AhDev App Dashboard Home"
              >
                <BrandMark className="h-8 w-8 shrink-0" />
                {!collapsed ? (
                  <span className="truncate text-sm font-semibold tracking-tight text-white">
                    My AhDev App
                  </span>
                ) : null}
              </Link>
              {!collapsed ? (
                <button
                  type="button"
                  onClick={() => setCollapsed(true)}
                  aria-expanded={!collapsed}
                  aria-label="Collapse sidebar"
                  className="flex h-9 w-9 items-center justify-center rounded-[10px] text-[var(--sidebar-muted)] transition-colors hover:bg-white/15 hover:text-white"
                >
                  <CollapseIcon className="h-4 w-4" />
                </button>
              ) : null}
            </div>

            {collapsed ? (
              <div className="flex justify-center border-b border-[var(--sidebar-border)] py-2">
                <button
                  type="button"
                  onClick={() => setCollapsed(false)}
                  aria-expanded={!collapsed}
                  aria-label="Expand sidebar"
                  className="flex h-10 w-10 items-center justify-center rounded-[10px] text-[var(--sidebar-muted)] transition-colors hover:bg-white/15 hover:text-white"
                >
                  <CollapseIcon className="h-4 w-4" />
                </button>
              </div>
            ) : null}

            <nav className="flex-1 space-y-5 px-3 py-4" aria-label="Sidebar links">
              {NAV_GROUPS.map((group) => (
                <div key={group.label}>
                  {!collapsed ? (
                    <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-white/70">
                      {group.label}
                    </p>
                  ) : null}
                  <ul className="space-y-1">
                    {group.items.map((item) => {
                      const active = isRouteActive(item.href);
                      const Icon = item.icon;
                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            aria-current={active ? "page" : undefined}
                            aria-label={collapsed ? item.label : undefined}
                            title={collapsed ? item.label : undefined}
                            className={cn(
                              "relative flex min-h-[44px] items-center gap-3 rounded-[10px] px-3 text-sm transition-colors",
                              collapsed && "justify-center px-0",
                              active
                                ? "bg-[var(--sidebar-active-bg)] font-semibold text-white"
                                : "font-medium text-white/85 hover:bg-white/10 hover:text-white"
                            )}
                          >
                            {active ? (
                              <span
                                aria-hidden="true"
                                className="absolute left-0 top-2 bottom-2 w-1 rounded-r bg-white"
                              />
                            ) : null}
                            <Icon className="h-4 w-4 shrink-0" />
                            {!collapsed ? (
                              <span className="truncate">{item.label}</span>
                            ) : null}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </nav>

            <div className="border-t border-[var(--sidebar-border)] p-3">
              <div
                className={cn(
                  "rounded-[12px] border border-[var(--sidebar-border)] bg-black/15 p-3 text-white",
                  collapsed && "flex justify-center p-2"
                )}
                title={connection.message}
              >
                {collapsed ? (
                  <span
                    className={cn(
                      "h-2.5 w-2.5 rounded-full",
                      connectionBadge.dotClass
                    )}
                    aria-label={`API status: ${connectionBadge.label}`}
                  />
                ) : (
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-white/80">
                        Vercel &amp; GitHub
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-white/25 bg-white/15 px-2 py-0.5 text-[11px] font-medium text-white">
                        <span
                          aria-hidden="true"
                          className={cn(
                            "h-1.5 w-1.5 rounded-full",
                            connectionBadge.dotClass
                          )}
                        />
                        {connectionBadge.label}
                      </span>
                    </div>
                    <p className="mt-1.5 truncate text-xs text-white/80">
                      {session.authenticated
                        ? `Scope: ${
                            selectedTeamId === "personal"
                              ? "Personal account"
                              : teams.find((t) => t.id === selectedTeamId)
                                  ?.name || selectedTeamId
                          }`
                        : "Sign in to load account data"}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </aside>

          {/* Main column */}
          <div className="flex min-w-0 flex-1 flex-col">
            <header className="sticky top-0 z-20 flex min-h-[64px] flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 sm:px-6">
              <div className="flex items-center gap-3">
                <button
                  ref={mobileMenuButtonRef}
                  type="button"
                  onClick={() => setDrawerPathname(pathname)}
                  aria-label="Open navigation menu"
                  aria-expanded={mobileDrawerOpen}
                  className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] md:hidden"
                >
                  <MenuIcon className="h-5 w-5" />
                </button>
                <div className="flex items-center gap-2.5 md:hidden">
                  <BrandMark className="h-7 w-7" />
                </div>
                <div>
                  <p className="text-xs font-medium text-[var(--muted)]">
                    My AhDev App Dashboard
                  </p>
                  <p className="text-sm font-semibold text-[var(--foreground)]">
                    {getPageTitle(pathname)}
                  </p>
                </div>
              </div>

              <div className="flex flex-1 items-center justify-end gap-2 sm:gap-2.5">
                {session.authenticated ? (
                  <>
                    <form
                      onSubmit={handleSearchSubmit}
                      className="relative hidden max-w-[240px] flex-1 lg:block"
                    >
                      <label htmlFor="global-project-search" className="sr-only">
                        Search projects
                      </label>
                      <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
                      <input
                        id="global-project-search"
                        type="search"
                        value={globalSearch}
                        onChange={(e) => setGlobalSearch(e.target.value)}
                        placeholder="Search projects..."
                        className="min-h-[40px] w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] pl-9 pr-3 text-xs text-[var(--foreground)] placeholder:text-[var(--muted)]"
                      />
                    </form>

                    {teams.length > 0 ? (
                      <div className="hidden sm:block">
                        <label htmlFor="header-team-select" className="sr-only">
                          Select Vercel account or team
                        </label>
                        <select
                          id="header-team-select"
                          value={selectedTeamId}
                          onChange={(e) => setSelectedTeamId(e.target.value)}
                          className="min-h-[44px] max-w-[180px] rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] px-3 text-xs font-medium text-[var(--foreground)]"
                        >
                          <option value="personal">Personal Account</option>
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
                      aria-label="Refresh Vercel data"
                      title="Refresh data"
                      className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
                    >
                      <RefreshIcon className="h-4 w-4" />
                    </button>
                  </>
                ) : (
                  <span
                    className={cn(
                      "hidden items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium sm:inline-flex",
                      connectionBadge.classes
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        connectionBadge.dotClass
                      )}
                    />
                    {connectionBadge.label}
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
                  className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
                >
                  {theme === "dark" ? (
                    <SunIcon className="h-4 w-4" />
                  ) : (
                    <MoonIcon className="h-4 w-4" />
                  )}
                </button>

                <ProfileControl />
              </div>
            </header>

            <main
              id="main-content"
              className="flex-1 bg-[var(--background)] px-4 py-5 sm:px-6 lg:px-8"
            >
              {children}
            </main>

            <footer className="border-t border-[var(--border)] bg-[var(--surface)] px-4 py-4 pb-24 text-xs text-[var(--muted)] sm:px-6 lg:px-8 md:pb-4">
              <div className="flex flex-col items-center justify-between gap-1.5 sm:flex-row">
                <span>My AhDev App Dashboard</span>
                <span>
                  Made by{" "}
                  <span className="font-semibold text-[var(--foreground)]">
                    ahdev02
                  </span>
                </span>
              </div>
            </footer>
          </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileDrawerOpen ? (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation drawer"
        >
          <div
            className="fixed inset-0 bg-[#090D16]/60"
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
                className="flex h-11 w-11 items-center justify-center rounded-[10px] text-[var(--muted)] hover:bg-[var(--surface-muted)]"
              >
                <CloseIcon className="h-5 w-5" />
              </button>
            </div>

            <nav className="mt-4 flex-1 space-y-5">
              {NAV_GROUPS.map((group) => (
                <div key={group.label}>
                  <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                    {group.label}
                  </p>
                  <ul className="space-y-1">
                    {group.items.map((item) => {
                      const active = isRouteActive(item.href);
                      const Icon = item.icon;
                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            aria-current={active ? "page" : undefined}
                            onClick={() => setDrawerPathname(null)}
                            className={cn(
                              "relative flex min-h-[44px] items-center gap-3 rounded-[10px] px-3 text-sm",
                              active
                                ? "bg-[var(--primary-soft)] font-semibold text-[var(--primary-soft-text)]"
                                : "font-medium text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
                            )}
                          >
                            {active ? (
                              <span
                                aria-hidden="true"
                                className="absolute left-0 top-2 bottom-2 w-1 rounded-r bg-[var(--primary)]"
                              />
                            ) : null}
                            <Icon className="h-4 w-4" />
                            <span>{item.label}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </nav>

            <div className="border-t border-[var(--border)] pt-3">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium",
                  connectionBadge.classes
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    connectionBadge.dotClass
                  )}
                />
                {connectionBadge.label}
              </span>
            </div>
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
                    "flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-[10px] text-[11px] font-medium",
                    active
                      ? "bg-[var(--primary-soft)] font-semibold text-[var(--primary-soft-text)]"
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
