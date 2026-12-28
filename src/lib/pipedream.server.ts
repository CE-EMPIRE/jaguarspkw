/**
 * Server-only Pipedream Connect client for JAGUAR SPK (zero-dependency).
 *
 * REST contract verified against PipedreamHQ/pipedream-sdk-typescript (v2) wire tests:
 *  - POST /v1/oauth/token  body {grant_type:"client_credentials", client_id, client_secret}
 *      -> {access_token, token_type, expires_in}
 *  - POST /v1/connect/{project_id}/tokens  headers Bearer + x-pd-environment
 *      body {external_user_id} -> {token, expires_at, connect_link_url}
 *  - GET  /v1/connect/{project_id}/accounts?external_user_id=...
 *  - DELETE /v1/connect/{project_id}/accounts/{account_id}
 *
 * Env (server-only, never exposed to the client):
 *  - PIPEDREAM_CLIENT_ID / PIPEDREAM_CLIENT_SECRET  (OAuth client from Pipedream)
 *  - PIPEDREAM_PROJECT_ID      (default: proj_6xsd7EP)
 *  - PIPEDREAM_ENVIRONMENT     (default: production)
 *  - PIPEDREAM_EXTERNAL_USER_ID (default: jaguarspk-owner)
 */

const API_HOST = "https://api.pipedream.com";

type PipedreamConfig = {
  clientId: string;
  clientSecret: string;
  projectId: string;
  environment: string;
  externalUserId: string;
};

export function readPipedreamConfig(): PipedreamConfig | null {
  const clientId = process.env.PIPEDREAM_CLIENT_ID?.trim();
  const clientSecret = process.env.PIPEDREAM_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  return {
    clientId,
    clientSecret,
    projectId: process.env.PIPEDREAM_PROJECT_ID?.trim() || "proj_6xsd7EP",
    environment: process.env.PIPEDREAM_ENVIRONMENT?.trim() || "production",
    externalUserId:
      process.env.PIPEDREAM_EXTERNAL_USER_ID?.trim() || "jaguarspk-owner",
  };
}

export function pipedreamEnabled(): boolean {
  return readPipedreamConfig() !== null;
}

export class PipedreamError extends Error {
  status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.name = "PipedreamError";
    this.status = status;
  }
}

/** Cached developer access token (expires in ~1h; refresh 60s early). */
let cachedToken: { token: string; expiresAt: number } | null = null;

async function getAccessToken(cfg: PipedreamConfig): Promise<string> {
  const now = Date.now();
  if (cachedToken && cachedToken.expiresAt - 60_000 > now) return cachedToken.token;

  const res = await fetch(API_HOST + "/v1/oauth/token", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      grant_type: "client_credentials",
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
    }),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new PipedreamError(
      "Pipedream OAuth ล้มเหลว (ตรวจ PIPEDREAM_CLIENT_ID/SECRET)",
      res.status === 401 ? 503 : 502,
    );
  }
  const data = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) throw new PipedreamError("Pipedream ไม่คืน access_token");
  cachedToken = {
    token: data.access_token,
    expiresAt: now + (data.expires_in ?? 3600) * 1000,
  };
  return cachedToken.token;
}

async function pdFetch(
  cfg: PipedreamConfig,
  path: string,
  init?: RequestInit,
): Promise<unknown> {
  const token = await getAccessToken(cfg);
  const res = await fetch(API_HOST + path, {
    ...init,
    headers: {
      ...(init?.headers ?? {}),
      authorization: "Bearer " + token,
      "x-pd-environment": cfg.environment,
    },
    cache: "no-store",
  });
  if (!res.ok) {
    let detail = "";
    try {
      const errBody = (await res.json()) as { error?: string; message?: string };
      detail = errBody?.error ?? errBody?.message ?? "";
    } catch {
      /* ignore */
    }
    throw new PipedreamError(
      "Pipedream API ผิดพลาด" + (detail ? ": " + detail : ""),
      res.status === 404 ? 404 : 502,
    );
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

export type ConnectTokenResult = {
  token: string;
  expiresAt: string;
  connectLinkUrl: string;
};

/** Mint a single-use connect token + hosted Connect Link for the owner. */
export async function createConnectToken(): Promise<ConnectTokenResult> {
  const cfg = readPipedreamConfig();
  if (!cfg) throw new PipedreamError("ยังไม่ได้ตั้งค่า Pipedream", 503);
  const data = (await pdFetch(cfg, "/v1/connect/" + encodeURIComponent(cfg.projectId) + "/tokens", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ external_user_id: cfg.externalUserId }),
  })) as { token?: string; expires_at?: string; connect_link_url?: string };
  if (!data?.token || !data?.connect_link_url) {
    throw new PipedreamError("Pipedream ไม่คืน connect token");
  }
  return { token: data.token, expiresAt: data.expires_at ?? "", connectLinkUrl: data.connect_link_url };
}

export type PipedreamAccount = Record<string, unknown> & { id?: string };

/** List connected accounts for the configured external user (lenient parsing). */
export async function listConnectedAccounts(): Promise<PipedreamAccount[]> {
  const cfg = readPipedreamConfig();
  if (!cfg) throw new PipedreamError("ยังไม่ได้ตั้งค่า Pipedream", 503);
  const data = (await pdFetch(
    cfg,
    "/v1/connect/" +
      encodeURIComponent(cfg.projectId) +
      "/accounts?external_user_id=" +
      encodeURIComponent(cfg.externalUserId),
  )) as unknown;
  if (Array.isArray(data)) return data as PipedreamAccount[];
  const obj = data as { data?: unknown; accounts?: unknown };
  if (Array.isArray(obj?.data)) return obj.data as PipedreamAccount[];
  if (Array.isArray(obj?.accounts)) return obj.accounts as PipedreamAccount[];
  return [];
}

/** Disconnect (revoke) a connected account by id. */
export async function deleteConnectedAccount(accountId: string): Promise<void> {
  const cfg = readPipedreamConfig();
  if (!cfg) throw new PipedreamError("ยังไม่ได้ตั้งค่า Pipedream", 503);
  await pdFetch(
    cfg,
    "/v1/connect/" +
      encodeURIComponent(cfg.projectId) +
      "/accounts/" +
      encodeURIComponent(accountId),
    { method: "DELETE" },
  );
}
