import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { AuthSession, SessionUser } from "../types";

export const SESSION_COOKIE_NAME = "vcc_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days persistent login

export interface StoredBlobStore {
  id: string;
  name: string;
  token: string;
  projectName: string | null;
  region: string | null;
}

export interface EncryptedSessionPayload {
  user: SessionUser;
  authMode: "token" | "server";
  customToken?: string;
  defaultTeamId: string | null;
  customBlobStores?: StoredBlobStore[];
  customGitHubToken?: string;
  customGitHubUsername?: string;
  issuedAt: number;
}

const globalForSecret = globalThis as unknown as {
  __vccEphemeralSecret?: Buffer;
};

function getEncryptionKey(): Buffer {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return crypto.scryptSync(configured, "vcc-session-salt-v1", 32);
  }
  const fallbackSeed = process.env.VERCEL_ACCESS_TOKEN?.trim();
  if (fallbackSeed) {
    return crypto.scryptSync(fallbackSeed, "vcc-fallback-salt-v1", 32);
  }
  if (!globalForSecret.__vccEphemeralSecret) {
    globalForSecret.__vccEphemeralSecret = crypto.randomBytes(32);
  }
  return globalForSecret.__vccEphemeralSecret;
}

export function encryptSessionPayload(payload: EncryptedSessionPayload): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, encrypted]).toString("base64url");
}

export function decryptSessionPayload(
  token: string
): EncryptedSessionPayload | null {
  try {
    const raw = Buffer.from(token, "base64url");
    if (raw.length < 29) {
      return null;
    }
    const iv = raw.subarray(0, 12);
    const authTag = raw.subarray(12, 28);
    const ciphertext = raw.subarray(28);
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);
    const parsed = JSON.parse(decrypted.toString("utf8")) as EncryptedSessionPayload;
    if (
      !parsed ||
      !parsed.user ||
      typeof parsed.issuedAt !== "number" ||
      Date.now() - parsed.issuedAt > SESSION_TTL_SECONDS * 1000
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function verifyDashboardPassword(candidate: string): boolean {
  const configured = process.env.DASHBOARD_LOGIN_PASSWORD?.trim();
  if (!configured) {
    return false;
  }
  const a = Buffer.from(candidate, "utf8");
  const b = Buffer.from(configured, "utf8");
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

export async function readSessionFromCookies(): Promise<EncryptedSessionPayload | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!raw) {
    return null;
  }
  return decryptSessionPayload(raw);
}

export async function writeSessionCookie(
  payload: EncryptedSessionPayload
): Promise<void> {
  const cookieStore = await cookies();
  const encoded = encryptSessionPayload(payload);
  cookieStore.set(SESSION_COOKIE_NAME, encoded, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
    expires: new Date(Date.now() + SESSION_TTL_SECONDS * 1000),
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export function getEnvConfiguredBlobStores(): StoredBlobStore[] {
  const stores: StoredBlobStore[] = [];
  const rawConfig = process.env.BLOB_STORE_CONFIG?.trim();
  if (rawConfig) {
    try {
      const parsed = JSON.parse(rawConfig);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && typeof item.token === "string" && item.token.trim()) {
            stores.push({
              id:
                typeof item.id === "string" && item.id.trim()
                  ? item.id.trim()
                  : `store_${stores.length + 1}`,
              name:
                typeof item.name === "string" && item.name.trim()
                  ? item.name.trim()
                  : `Blob Store ${stores.length + 1}`,
              token: item.token.trim(),
              projectName:
                typeof item.projectName === "string" ? item.projectName : null,
              region: typeof item.region === "string" ? item.region : null,
            });
          }
        }
      }
    } catch {
      // Ignore malformed env config rather than crashing startup
    }
  }

  const singleToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  if (singleToken) {
    const alreadyExists = stores.some((s) => s.token === singleToken);
    if (!alreadyExists) {
      stores.push({
        id: "env_default_blob",
        name: process.env.BLOB_STORE_NAME?.trim() || "Default Blob Store",
        token: singleToken,
        projectName: process.env.BLOB_STORE_PROJECT?.trim() || null,
        region: process.env.BLOB_STORE_REGION?.trim() || null,
      });
    }
  }

  return stores;
}

export async function resolveServerCredentials(): Promise<{
  session: EncryptedSessionPayload | null;
  vercelToken: string | null;
  defaultTeamId: string | null;
  blobStores: Array<StoredBlobStore & { source: "env" | "session" }>;
  githubToken: string | null;
  githubUsername: string | null;
}> {
  const session = await readSessionFromCookies();
  if (!session) {
    return {
      session: null,
      vercelToken: null,
      defaultTeamId: null,
      blobStores: [],
      githubToken: null,
      githubUsername: null,
    };
  }

  const serverToken = process.env.VERCEL_ACCESS_TOKEN?.trim() || null;
  const vercelToken =
    session.authMode === "token"
      ? session.customToken || null
      : serverToken || session.customToken || null;

  const envStores = getEnvConfiguredBlobStores().map((s) => ({
    ...s,
    source: "env" as const,
  }));
  const sessionStores = (session.customBlobStores ?? []).map((s) => ({
    ...s,
    source: "session" as const,
  }));

  const merged: Array<StoredBlobStore & { source: "env" | "session" }> = [
    ...envStores,
  ];
  for (const store of sessionStores) {
    if (!merged.some((m) => m.id === store.id || m.token === store.token)) {
      merged.push(store);
    }
  }

  const githubToken =
    session.customGitHubToken?.trim() ||
    process.env.GITHUB_TOKEN?.trim() ||
    null;
  const githubUsername =
    session.customGitHubUsername?.trim() ||
    process.env.GITHUB_USERNAME?.trim() ||
    null;

  return {
    session,
    vercelToken,
    defaultTeamId:
      session.defaultTeamId ?? process.env.VERCEL_TEAM_ID?.trim() ?? null,
    blobStores: merged,
    githubToken,
    githubUsername,
  };
}

export async function getPublicAuthSession(): Promise<AuthSession> {
  const session = await readSessionFromCookies();
  const hasServerToken = Boolean(process.env.VERCEL_ACCESS_TOKEN?.trim());
  const hasPasswordProtection = Boolean(
    process.env.DASHBOARD_LOGIN_PASSWORD?.trim()
  );

  const envGithubToken = Boolean(process.env.GITHUB_TOKEN?.trim());
  const envGithubUsername = process.env.GITHUB_USERNAME?.trim() || null;

  if (!session) {
    return {
      authenticated: false,
      user: null,
      authMode: null,
      defaultTeamId: null,
      hasServerToken,
      hasPasswordProtection,
      blobStoresCount: getEnvConfiguredBlobStores().length,
      githubConfigured: envGithubToken || Boolean(envGithubUsername),
      githubUsername: envGithubUsername,
    };
  }

  const envCount = getEnvConfiguredBlobStores().length;
  const sessionCount = session.customBlobStores?.length ?? 0;
  const effectiveGithubUsername =
    session.customGitHubUsername?.trim() || envGithubUsername;
  const githubConfigured =
    Boolean(session.customGitHubToken?.trim()) ||
    envGithubToken ||
    Boolean(effectiveGithubUsername);

  return {
    authenticated: true,
    user: session.user,
    authMode: session.authMode,
    defaultTeamId:
      session.defaultTeamId ?? process.env.VERCEL_TEAM_ID?.trim() ?? null,
    hasServerToken,
    hasPasswordProtection,
    blobStoresCount: envCount + sessionCount,
    githubConfigured,
    githubUsername: effectiveGithubUsername,
  };
}
