import { mapDeploymentCategory } from "../format";
import type {
  BillingUsageServiceItem,
  BillingUsageSummary,
  BlobStoreSnapshot,
  DeploymentDetail,
  DeploymentEventItem,
  DeploymentSummary,
  DomainInfo,
  ProjectDetail,
  ProjectSummary,
  SessionUser,
  VercelTeam,
} from "../types";
import { VercelApiError, vercelFetch } from "./client";

interface RawUserResponse {
  user?: {
    id?: string;
    uid?: string;
    username?: string;
    name?: string | null;
    email?: string | null;
    avatar?: string | null;
  };
}

interface RawTeamsResponse {
  teams?: Array<{
    id: string;
    slug: string;
    name: string;
    avatar?: string | null;
  }>;
}

interface RawDeployment {
  uid?: string;
  id?: string;
  name?: string;
  projectId?: string;
  url?: string;
  inspectorUrl?: string;
  readyState?: string;
  state?: string;
  status?: string;
  target?: string | null;
  createdAt?: number;
  created?: number;
  ready?: number;
  readyAt?: number;
  buildingAt?: number;
  meta?: Record<string, unknown>;
  creator?: {
    username?: string;
    email?: string;
    uid?: string;
  };
  regions?: string[];
  alias?: string[];
  errorMessage?: string;
}

interface RawProject {
  id: string;
  name: string;
  framework?: string | null;
  createdAt?: number;
  updatedAt?: number;
  nodeVersion?: string | null;
  rootDirectory?: string | null;
  buildCommand?: string | null;
  outputDirectory?: string | null;
  installCommand?: string | null;
  link?: {
    type?: string;
    org?: string;
    repo?: string;
    productionBranch?: string;
  };
  targets?: {
    production?: RawDeployment & {
      alias?: string[];
    };
  };
  latestDeployments?: RawDeployment[];
}

function getStringMeta(
  meta: Record<string, unknown> | undefined,
  keys: string[]
): string | null {
  if (!meta) return null;
  for (const key of keys) {
    const val = meta[key];
    if (typeof val === "string" && val.trim()) {
      return val.trim();
    }
  }
  return null;
}

function normalizeDeployment(raw: RawDeployment): DeploymentSummary {
  const id = raw.uid ?? raw.id ?? "";
  const rawState = raw.readyState ?? raw.state ?? raw.status ?? "UNKNOWN";
  const createdAt = raw.createdAt ?? raw.created ?? 0;
  const readyAt = raw.ready ?? raw.readyAt ?? null;
  const buildingAt = raw.buildingAt ?? null;

  let durationMs: number | null = null;
  if (readyAt && createdAt && readyAt >= createdAt) {
    durationMs = readyAt - createdAt;
  }

  const branch = getStringMeta(raw.meta, [
    "githubCommitRef",
    "gitlabCommitRef",
    "bitbucketCommitRef",
    "branch",
  ]);
  const commitMessage = getStringMeta(raw.meta, [
    "githubCommitMessage",
    "gitlabCommitMessage",
    "bitbucketCommitMessage",
  ]);
  const commitSha = getStringMeta(raw.meta, [
    "githubCommitSha",
    "gitlabCommitSha",
    "bitbucketCommitSha",
  ]);

  const rawUrl = raw.url
    ? raw.url.startsWith("http")
      ? raw.url
      : `https://${raw.url}`
    : "";

  return {
    id,
    name: raw.name ?? "Unnamed project",
    projectId: raw.projectId ?? null,
    url: rawUrl,
    inspectorUrl: raw.inspectorUrl ?? null,
    state: rawState,
    category: mapDeploymentCategory(rawState),
    target: raw.target ?? null,
    createdAt,
    readyAt,
    buildingAt,
    durationMs,
    branch,
    commitMessage,
    commitSha: commitSha ? commitSha.slice(0, 7) : null,
    creator: raw.creator?.username ?? raw.creator?.email ?? null,
  };
}

function normalizeProject(
  raw: RawProject,
  accountSlug?: string
): ProjectSummary {
  const prodTarget = raw.targets?.production;
  const latestDep =
    prodTarget ??
    (raw.latestDeployments && raw.latestDeployments.length > 0
      ? raw.latestDeployments[0]
      : undefined);

  const aliasCandidate =
    prodTarget?.alias?.find((a) => !a.endsWith(".vercel.app")) ??
    prodTarget?.alias?.[0] ??
    prodTarget?.url ??
    latestDep?.url ??
    null;

  const productionDomain = aliasCandidate
    ? aliasCandidate.replace(/^https?:\/\//, "")
    : null;

  const ownerSegment = accountSlug || "~";
  const vercelUrl = `https://vercel.com/${encodeURIComponent(
    ownerSegment
  )}/${encodeURIComponent(raw.name)}`;

  return {
    id: raw.id,
    name: raw.name,
    framework: raw.framework ?? null,
    createdAt: raw.createdAt ?? 0,
    updatedAt: raw.updatedAt ?? raw.createdAt ?? 0,
    productionDomain,
    productionBranch: raw.link?.productionBranch ?? null,
    latestDeployment: latestDep ? normalizeDeployment(latestDep) : null,
    repo: raw.link?.type
      ? {
          type: raw.link.type,
          org: raw.link.org ?? null,
          repo: raw.link.repo ?? null,
          productionBranch: raw.link.productionBranch ?? null,
        }
      : null,
    vercelUrl,
    nodeVersion: raw.nodeVersion ?? null,
  };
}

export async function fetchVercelUser(token: string): Promise<SessionUser> {
  const data = await vercelFetch<RawUserResponse>("/v2/user", { token });
  const u = data.user;
  if (!u) {
    throw new VercelApiError("Invalid /v2/user response", 502, "invalid_payload");
  }
  const avatarUrl = u.avatar
    ? u.avatar.startsWith("http")
      ? u.avatar
      : `https://vercel.com/api/www/avatar/${u.avatar}?s=80`
    : null;

  return {
    id: u.id ?? u.uid ?? u.username ?? "vercel-user",
    username: u.username ?? "vercel-user",
    name: u.name ?? null,
    email: u.email ?? null,
    avatar: avatarUrl,
  };
}

export async function fetchVercelTeams(token: string): Promise<VercelTeam[]> {
  const data = await vercelFetch<RawTeamsResponse>("/v2/teams", {
    token,
    params: { limit: 50 },
  });
  return (data.teams ?? []).map((t) => ({
    id: t.id,
    slug: t.slug,
    name: t.name,
    avatar: t.avatar
      ? t.avatar.startsWith("http")
        ? t.avatar
        : `https://vercel.com/api/www/avatar/${t.avatar}?s=64`
      : null,
  }));
}

export async function fetchProjects(
  token: string,
  teamId?: string | null,
  accountSlug?: string,
  search?: string
): Promise<ProjectSummary[]> {
  const projects: ProjectSummary[] = [];
  let until: number | undefined = undefined;

  for (let page = 0; page < 4; page++) {
    const response: {
      projects?: RawProject[];
      pagination?: { next?: number | null };
    } = await vercelFetch("/v9/projects", {
      token,
      teamId,
      params: {
        limit: 100,
        until,
        search: search || undefined,
      },
    });

    const batch = response.projects ?? [];
    for (const p of batch) {
      projects.push(normalizeProject(p, accountSlug));
    }

    const nextCursor = response.pagination?.next;
    if (!nextCursor || batch.length === 0) {
      break;
    }
    until = nextCursor;
  }

  return projects;
}

export async function fetchProjectDetail(
  token: string,
  idOrName: string,
  teamId?: string | null,
  accountSlug?: string
): Promise<ProjectDetail> {
  const safeId = encodeURIComponent(idOrName);
  const [rawProject, domainsRes, deploymentsRes] = await Promise.all([
    vercelFetch<RawProject>(`/v9/projects/${safeId}`, { token, teamId }),
    vercelFetch<{
      domains?: Array<{
        name: string;
        verified?: boolean;
        redirect?: string | null;
        gitBranch?: string | null;
        createdAt?: number;
      }>;
    }>(`/v9/projects/${safeId}/domains`, { token, teamId }).catch(() => ({
      domains: [],
    })),
    vercelFetch<{ deployments?: RawDeployment[] }>("/v6/deployments", {
      token,
      teamId,
      params: {
        projectId: idOrName,
        limit: 12,
      },
    }).catch(() => ({ deployments: [] })),
  ]);

  const base = normalizeProject(rawProject, accountSlug);
  const domains: DomainInfo[] = (domainsRes.domains ?? []).map((d) => ({
    name: d.name,
    verified: Boolean(d.verified),
    redirect: d.redirect ?? null,
    gitBranch: d.gitBranch ?? null,
    createdAt: d.createdAt ?? null,
  }));

  const recentDeployments = (deploymentsRes.deployments ?? []).map(
    normalizeDeployment
  );

  if (!base.latestDeployment && recentDeployments.length > 0) {
    base.latestDeployment = recentDeployments[0];
  }

  return {
    ...base,
    rootDirectory: rawProject.rootDirectory ?? null,
    buildCommand: rawProject.buildCommand ?? null,
    outputDirectory: rawProject.outputDirectory ?? null,
    installCommand: rawProject.installCommand ?? null,
    domains,
    recentDeployments,
    environments: ["Production", "Preview", "Development"],
  };
}

export interface DeploymentQueryFilters {
  projectId?: string;
  target?: string;
  state?: string;
  since?: number;
  until?: number;
  limit?: number;
}

export async function fetchDeployments(
  token: string,
  teamId?: string | null,
  filters?: DeploymentQueryFilters
): Promise<{ deployments: DeploymentSummary[]; nextCursor: number | null }> {
  const response = await vercelFetch<{
    deployments?: RawDeployment[];
    pagination?: { next?: number | null };
  }>("/v6/deployments", {
    token,
    teamId,
    params: {
      projectId: filters?.projectId,
      target:
        filters?.target && filters.target !== "all"
          ? filters.target
          : undefined,
      state:
        filters?.state && filters.state !== "all" ? filters.state : undefined,
      since: filters?.since,
      until: filters?.until,
      limit: filters?.limit ?? 50,
    },
  });

  return {
    deployments: (response.deployments ?? []).map(normalizeDeployment),
    nextCursor: response.pagination?.next ?? null,
  };
}

export async function fetchDeploymentDetail(
  token: string,
  idOrUrl: string,
  teamId?: string | null
): Promise<DeploymentDetail> {
  const safeId = encodeURIComponent(idOrUrl);
  const [raw, eventsRaw] = await Promise.all([
    vercelFetch<RawDeployment>(`/v13/deployments/${safeId}`, { token, teamId }),
    vercelFetch<
      Array<{
        id?: string;
        type?: string;
        created?: number;
        payload?: { text?: string };
        text?: string;
      }>
    >(`/v2/deployments/${safeId}/events`, {
      token,
      teamId,
      params: { limit: 40 },
    }).catch(() => []),
  ]);

  const base = normalizeDeployment(raw);
  const events: DeploymentEventItem[] = Array.isArray(eventsRaw)
    ? eventsRaw
        .map((ev, index) => ({
          id: ev.id ?? `evt_${index}`,
          type: ev.type ?? "log",
          created: ev.created ?? 0,
          text: ev.payload?.text ?? ev.text ?? "",
        }))
        .filter((ev) => ev.text.length > 0)
        .slice(-30)
    : [];

  return {
    ...base,
    regions: raw.regions ?? [],
    alias: raw.alias ?? [],
    buildError: raw.errorMessage ?? null,
    events,
  };
}

export async function fetchBillingUsageSummary(
  token: string,
  teamId?: string | null
): Promise<BillingUsageSummary> {
  if (!teamId || teamId === "personal") {
    return {
      available: false,
      reason:
        "FOCUS billing charges endpoint requires a Vercel Team scope. Personal Hobby account billing totals are not exposed via this public endpoint.",
      periodStart: null,
      periodEnd: null,
      totalCostUsd: null,
      currency: null,
      serviceBreakdown: [],
    };
  }

  const now = new Date();
  const periodStartDate = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
  );
  const fromIso = periodStartDate.toISOString();
  const toIso = now.toISOString();

  try {
    const rawJsonl = await vercelFetch<string>("/v1/billing/charges", {
      token,
      teamId,
      params: {
        from: fromIso,
        to: toIso,
      },
      rawText: true,
    });

    const lines = rawJsonl
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    const byService = new Map<
      string,
      { costUsd: number; quantity: number | null; unit: string | null }
    >();
    let totalCostUsd = 0;
    let currency: string | null = "USD";

    for (const line of lines) {
      try {
        const record = JSON.parse(line) as {
          ServiceName?: string;
          BilledCost?: number;
          EffectiveCost?: number;
          BillingCurrency?: string;
          ConsumedQuantity?: number;
          ConsumedUnit?: string;
        };
        const service = record.ServiceName || "Other Vercel Usage";
        const cost = Number(record.BilledCost ?? record.EffectiveCost ?? 0);
        if (record.BillingCurrency) {
          currency = record.BillingCurrency;
        }
        totalCostUsd += Number.isFinite(cost) ? cost : 0;

        const existing = byService.get(service) ?? {
          costUsd: 0,
          quantity: 0,
          unit: record.ConsumedUnit ?? null,
        };
        existing.costUsd += Number.isFinite(cost) ? cost : 0;
        if (typeof record.ConsumedQuantity === "number") {
          existing.quantity =
            (existing.quantity ?? 0) + record.ConsumedQuantity;
        }
        if (!existing.unit && record.ConsumedUnit) {
          existing.unit = record.ConsumedUnit;
        }
        byService.set(service, existing);
      } catch {
        // Ignore malformed JSONL line
      }
    }

    const serviceBreakdown: BillingUsageServiceItem[] = Array.from(
      byService.entries()
    )
      .map(([serviceName, data]) => ({
        serviceName,
        costUsd: Number(data.costUsd.toFixed(4)),
        quantity:
          data.quantity !== null ? Number(data.quantity.toFixed(3)) : null,
        unit: data.unit,
      }))
      .sort((a, b) => b.costUsd - a.costUsd);

    return {
      available: true,
      reason: null,
      periodStart: fromIso,
      periodEnd: toIso,
      totalCostUsd: Number(totalCostUsd.toFixed(2)),
      currency,
      serviceBreakdown,
    };
  } catch (err) {
    const message =
      err instanceof VercelApiError
        ? `Billing API unavailable (${err.status}): ${err.message}`
        : "Billing charges data is unavailable through the public API for this account.";

    return {
      available: false,
      reason: message,
      periodStart: fromIso,
      periodEnd: toIso,
      totalCostUsd: null,
      currency: null,
      serviceBreakdown: [],
    };
  }
}

export async function fetchVercelBlobStores(
  token: string,
  teamId?: string | null
): Promise<BlobStoreSnapshot[]> {
  try {
    const data = await vercelFetch<{
      stores?: Array<{
        id: string;
        name: string;
        type?: string;
        region?: string | null;
        size?: number;
        count?: number;
        updatedAt?: number;
        projectsMetadata?: Array<{ name?: string }>;
      }>;
    }>("/v1/storage/stores", { token, teamId });

    return (data.stores ?? [])
      .filter((s) => s.type === "blob")
      .map((s) => ({
        id: s.id,
        name: s.name,
        projectName: s.projectsMetadata?.[0]?.name ?? null,
        region: s.region ?? null,
        source: "vercel_api" as const,
        status: "connected" as const,
        blobCount: typeof s.count === "number" ? s.count : null,
        totalBytes: typeof s.size === "number" ? s.size : null,
        lastScannedAt: s.updatedAt
          ? new Date(s.updatedAt).toISOString()
          : new Date().toISOString(),
        error: null,
        truncated: false,
      }));
  } catch {
    return [];
  }
}
