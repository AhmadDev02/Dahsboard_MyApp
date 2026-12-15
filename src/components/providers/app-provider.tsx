"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { AuthSession, ConnectionHealth, VercelTeam } from "@/lib/types";

type ThemeMode = "light" | "dark";

interface AppContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
  session: AuthSession;
  sessionLoading: boolean;
  connection: ConnectionHealth;
  teams: VercelTeam[];
  selectedTeamId: string;
  setSelectedTeamId: (teamId: string) => void;
  timeRange: 7 | 30;
  setTimeRange: (days: 7 | 30) => void;
  globalSearch: string;
  setGlobalSearch: (query: string) => void;
  refreshCounter: number;
  triggerRefresh: () => void;
  loginModalOpen: boolean;
  openLoginModal: () => void;
  closeLoginModal: () => void;
  completeLogin: (nextSession: AuthSession) => void;
  logout: () => Promise<void>;
  updateTeams: (nextTeams: VercelTeam[]) => void;
  setConnectionHealth: (health: ConnectionHealth) => void;
}

const DEFAULT_SESSION: AuthSession = {
  authenticated: false,
  user: null,
  authMode: null,
  defaultTeamId: null,
  hasServerToken: false,
  hasPasswordProtection: false,
  blobStoresCount: 0,
  githubConfigured: false,
  githubUsername: null,
};

const DEFAULT_CONNECTION: ConnectionHealth = {
  state: "disconnected",
  message: "Sign in from the profile menu to connect your Vercel account.",
  checkedAt: "",
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [session, setSession] = useState<AuthSession>(DEFAULT_SESSION);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [connection, setConnection] =
    useState<ConnectionHealth>(DEFAULT_CONNECTION);
  const [teams, setTeams] = useState<VercelTeam[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState<string>("personal");
  const [timeRange, setTimeRange] = useState<7 | 30>(7);
  const [globalSearch, setGlobalSearch] = useState<string>("");
  const [refreshCounter, setRefreshCounter] = useState(0);
  const [loginModalOpen, setLoginModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const syncThemeTimer = setTimeout(() => {
      if (!active) return;
      const isDark = document.documentElement.classList.contains("dark");
      setTheme(isDark ? "dark" : "light");
    }, 0);
    return () => {
      active = false;
      clearTimeout(syncThemeTimer);
    };
  }, []);

  const fetchSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/session", { cache: "no-store" });
      if (!res.ok) {
        setSession(DEFAULT_SESSION);
        return;
      }
      const data = (await res.json()) as AuthSession;
      setSession(data);
      if (data.authenticated) {
        if (data.defaultTeamId) {
          setSelectedTeamId(data.defaultTeamId);
        }
        setConnection({
          state: "connected",
          message: "Connected to Vercel REST API.",
          checkedAt: new Date().toISOString(),
        });
      } else {
        setConnection(DEFAULT_CONNECTION);
        setTeams([]);
      }
    } catch {
      setSession(DEFAULT_SESSION);
    } finally {
      setSessionLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchSession();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchSession]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === "light" ? "dark" : "light";
      document.documentElement.classList.toggle("dark", next === "dark");
      try {
        localStorage.setItem("vcc_theme", next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const triggerRefresh = useCallback(() => {
    setRefreshCounter((c) => c + 1);
  }, []);

  const openLoginModal = useCallback(() => {
    setLoginModalOpen(true);
  }, []);

  const closeLoginModal = useCallback(() => {
    setLoginModalOpen(false);
  }, []);

  const completeLogin = useCallback((nextSession: AuthSession) => {
    setSession(nextSession);
    if (nextSession.defaultTeamId) {
      setSelectedTeamId(nextSession.defaultTeamId);
    } else {
      setSelectedTeamId("personal");
    }
    setConnection({
      state: "connected",
      message: "Signed in and connected to Vercel REST API.",
      checkedAt: new Date().toISOString(),
    });
    setLoginModalOpen(false);
    setRefreshCounter((c) => c + 1);
  }, []);

  const logout = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
      const data = res.ok
        ? ((await res.json()) as AuthSession)
        : DEFAULT_SESSION;
      setSession(data);
    } catch {
      setSession(DEFAULT_SESSION);
    }
    setTeams([]);
    setSelectedTeamId("personal");
    setGlobalSearch("");
    setConnection(DEFAULT_CONNECTION);
  }, []);

  const updateTeams = useCallback((nextTeams: VercelTeam[]) => {
    setTeams(nextTeams);
  }, []);

  const setConnectionHealth = useCallback((health: ConnectionHealth) => {
    setConnection(health);
  }, []);

  return (
    <AppContext.Provider
      value={{
        theme,
        toggleTheme,
        session,
        sessionLoading,
        connection,
        teams,
        selectedTeamId,
        setSelectedTeamId,
        timeRange,
        setTimeRange,
        globalSearch,
        setGlobalSearch,
        refreshCounter,
        triggerRefresh,
        loginModalOpen,
        openLoginModal,
        closeLoginModal,
        completeLogin,
        logout,
        updateTeams,
        setConnectionHealth,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used inside AppProvider");
  }
  return ctx;
}
