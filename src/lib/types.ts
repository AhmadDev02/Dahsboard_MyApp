export type DeploymentCategory =
  | "success"
  | "in_progress"
  | "failed"
  | "canceled"
  | "other";

export interface SessionUser {
  id: string;
  username: string;
  name: string | null;
  email: string | null;
  avatar: string | null;
}

export interface AuthSession {
  authenticated: boolean;
  user: SessionUser | null;
  authMode: "token" | "server" | null;
  defaultTeamId: string | null;
  hasServerToken: boolean;
  hasPasswordProtection: boolean;
  blobStoresCount: number;
  githubConfigured: boolean;
  githubUsername: string | null;
}

export interface GitHubUserSummary {
  login: string;
  name: string | null;
  avatarUrl: string | null;
  htmlUrl: string;
  publicRepos: number;
  totalPrivateRepos: number | null;
}

export interface GitHubRepoSummary {
  id: number;
  name: string;
  fullName: string;
  owner: string;
  private: boolean;
  htmlUrl: string;
  description: string | null;
  language: string | null;
  defaultBranch: string;
  stargazersCount: number;
  openIssuesCount: number;
  pushedAt: string;
  updatedAt: string;
}

export interface GitHubCommitItem {
  sha: string;
  shortSha: string;
  message: string;
  authorName: string;
  authorAvatar: string | null;
  date: string;
  htmlUrl: string;
  repoFullName: string;
}

export interface GitHubDailyCommitPoint {
  dateKey: string;
  commits: number;
}

export interface GitHubOverviewData {
  configured: boolean;
  authenticatedMode: "token" | "public" | "none";
  user: GitHubUserSummary | null;
  repos: GitHubRepoSummary[];
  recentCommits: GitHubCommitItem[];
  dailyCommits: GitHubDailyCommitPoint[];
  languageBreakdown: Array<{ language: string; count: number }>;
  error: string | null;
}

export interface VercelTeam {
  id: string;
  slug: string;
  name: string;
  avatar: string | null;
}

export interface DeploymentSummary {
  id: string;
  name: string;
  projectId: string | null;
  url: string;
  inspectorUrl: string | null;
  state: string;
  category: DeploymentCategory;
  target: string | null;
  createdAt: number;
  readyAt: number | null;
  buildingAt: number | null;
  durationMs: number | null;
  branch: string | null;
  commitMessage: string | null;
  commitSha: string | null;
  creator: string | null;
}

export interface ProjectRepoLink {
  type: string;
  org: string | null;
  repo: string | null;
  productionBranch: string | null;
}

export interface ProjectSummary {
  id: string;
  name: string;
  framework: string | null;
  createdAt: number;
  updatedAt: number;
  productionDomain: string | null;
  productionBranch: string | null;
  latestDeployment: DeploymentSummary | null;
  repo: ProjectRepoLink | null;
  vercelUrl: string;
  nodeVersion: string | null;
}

export interface DomainInfo {
  name: string;
  verified: boolean;
  redirect: string | null;
  gitBranch: string | null;
  createdAt: number | null;
}

export interface ProjectDetail extends ProjectSummary {
  rootDirectory: string | null;
  buildCommand: string | null;
  outputDirectory: string | null;
  installCommand: string | null;
  domains: DomainInfo[];
  recentDeployments: DeploymentSummary[];
  environments: string[];
}

export interface DeploymentEventItem {
  id: string;
  type: string;
  created: number;
  text: string;
}

export interface DeploymentDetail extends DeploymentSummary {
  regions: string[];
  alias: string[];
  buildError: string | null;
  events: DeploymentEventItem[];
}

export interface BlobStoreConfigPublic {
  id: string;
  name: string;
  projectName: string | null;
  region: string | null;
  source: "env" | "session" | "vercel_api";
}

export interface BlobItemPublic {
  pathname: string;
  size: number;
  uploadedAt: string;
  contentType: string | null;
  storeId: string;
  storeName: string;
  url: string | null;
}

export interface BlobStoreSnapshot extends BlobStoreConfigPublic {
  status: "connected" | "idle" | "scanning" | "error";
  blobCount: number | null;
  totalBytes: number | null;
  lastScannedAt: string | null;
  error: string | null;
  truncated: boolean;
}

export interface StorageOverviewResponse {
  configured: boolean;
  stores: BlobStoreSnapshot[];
  totalStores: number;
  totalFiles: number | null;
  totalBytes: number | null;
  largestStore: { id: string; name: string; totalBytes: number } | null;
  lastScannedAt: string | null;
  items: BlobItemPublic[];
}

export interface BillingUsageServiceItem {
  serviceName: string;
  costUsd: number;
  quantity: number | null;
  unit: string | null;
}

export interface BillingUsageSummary {
  available: boolean;
  reason: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  totalCostUsd: number | null;
  currency: string | null;
  serviceBreakdown: BillingUsageServiceItem[];
}

export interface ConnectionHealth {
  state:
    | "connected"
    | "disconnected"
    | "unauthorized"
    | "rate_limited"
    | "error";
  message: string;
  checkedAt: string;
  retryAfterSeconds?: number;
}
