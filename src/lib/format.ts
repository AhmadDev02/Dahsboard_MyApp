import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { DeploymentCategory } from "./types";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Formats a byte size using base-1024 units consistently across storage views.
 */
export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes)) {
    return "Unavailable";
  }
  if (bytes === 0) {
    return "0 B";
  }
  const units = ["B", "KB", "MB", "GB", "TB"];
  const exponent = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );
  const value = bytes / Math.pow(1024, exponent);
  const decimals = exponent === 0 ? 0 : value >= 100 ? 1 : 2;
  return `${value.toFixed(decimals)} ${units[exponent]}`;
}

export function formatDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || ms < 0) {
    return "Unavailable";
  }
  const totalSeconds = Math.round(ms / 1000);
  if (totalSeconds < 60) {
    return `${totalSeconds}s`;
  }
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes < 60) {
    return `${minutes}m ${seconds}s`;
  }
  const hours = Math.floor(minutes / 60);
  const remMinutes = minutes % 60;
  return `${hours}h ${remMinutes}m`;
}

export function formatRelativeTime(input: number | string | null | undefined): string {
  if (input === null || input === undefined) {
    return "Never";
  }
  const timestamp = typeof input === "number" ? input : Date.parse(input);
  if (Number.isNaN(timestamp)) {
    return "Unknown";
  }
  const diffSeconds = Math.round((Date.now() - timestamp) / 1000);
  if (diffSeconds < 45) {
    return "Just now";
  }
  const diffMinutes = Math.round(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `${diffMinutes}m ago`;
  }
  const diffHours = Math.round(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours}h ago`;
  }
  const diffDays = Math.round(diffHours / 24);
  if (diffDays < 30) {
    return `${diffDays}d ago`;
  }
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(timestamp));
}

export function formatDateTimeWithZone(
  input: number | string | null | undefined
): string {
  if (input === null || input === undefined) {
    return "Unavailable";
  }
  const date = typeof input === "number" ? new Date(input) : new Date(input);
  if (Number.isNaN(date.getTime())) {
    return "Unavailable";
  }
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(date);
}

export function mapDeploymentCategory(state: string | null | undefined): DeploymentCategory {
  const normalized = (state ?? "").toUpperCase();
  if (normalized === "READY") {
    return "success";
  }
  if (
    normalized === "QUEUED" ||
    normalized === "INITIALIZING" ||
    normalized === "BUILDING"
  ) {
    return "in_progress";
  }
  if (normalized === "ERROR") {
    return "failed";
  }
  if (normalized === "CANCELED" || normalized === "CANCELLED") {
    return "canceled";
  }
  return "other";
}

export function formatDeploymentLabel(state: string | null | undefined): string {
  const category = mapDeploymentCategory(state);
  switch (category) {
    case "success":
      return "Ready";
    case "in_progress":
      return state
        ? state.charAt(0).toUpperCase() + state.slice(1).toLowerCase()
        : "Building";
    case "failed":
      return "Error";
    case "canceled":
      return "Canceled";
    default:
      return state || "Unknown";
  }
}

export function formatFrameworkName(framework: string | null | undefined): string {
  if (!framework) {
    return "Other";
  }
  const labels: Record<string, string> = {
    nextjs: "Next.js",
    vite: "Vite",
    remix: "Remix",
    astro: "Astro",
    nuxtjs: "Nuxt",
    sveltekit: "SvelteKit",
    svelte: "Svelte",
    gatsby: "Gatsby",
    create_react_app: "Create React App",
    vue: "Vue",
    angular: "Angular",
    hugo: "Hugo",
    jekyll: "Jekyll",
    python: "Python",
    fastapi: "FastAPI",
    flask: "Flask",
    hono: "Hono",
    express: "Express",
    nestjs: "NestJS",
    solidstart: "SolidStart",
    storybook: "Storybook",
  };
  return labels[framework.toLowerCase()] ?? framework;
}
