import { assetPath } from "./synced";

const SESSION_KEY = "framevault-auth-session-v1";
const PUSH_TOKEN_SESSION_KEY = "framevault-push-token-session-v1";

export interface AuthPushCipher {
  v: 1;
  iv: string;
  tag: string;
  ct: string;
}

export interface AuthConfig {
  username: string;
  /** Hex SHA-256 of `${username}\n${password}\n${salt}` */
  hash: string;
  salt: string;
  /** Optional AES-GCM blob of a GitHub Contents:Write token (from Actions). */
  push?: AuthPushCipher | null;
}

export interface AuthSession {
  username: string;
  /** Same hash as config after successful login — device stays unlocked. */
  token: string;
}

async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function sha256Bytes(text: string): Promise<Uint8Array> {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return new Uint8Array(digest);
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const clean = hex.trim();
  if (clean.length % 2 !== 0) throw new Error("Invalid hex");
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function asBufferSource(bytes: Uint8Array): BufferSource {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy;
}

export async function hashCredentials(
  username: string,
  password: string,
  salt: string,
): Promise<string> {
  return sha256Hex(`${username.trim()}\n${password}\n${salt}`);
}

/**
 * Owner credentials come only from public/data/auth.json
 * (written at build time from GitHub secrets VAULT_USERNAME + VAULT_PASSWORD).
 * No public “create login” — only you can unlock edits.
 */
export async function fetchAuthConfig(): Promise<AuthConfig | null> {
  try {
    const res = await fetch(assetPath("/data/auth.json"), { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<AuthConfig>;
    if (!data.username || !data.hash || !data.salt) return null;
    const push =
      data.push &&
      data.push.v === 1 &&
      typeof data.push.iv === "string" &&
      typeof data.push.tag === "string" &&
      typeof data.push.ct === "string"
        ? data.push
        : null;
    return {
      username: data.username,
      hash: data.hash,
      salt: data.salt,
      push,
    };
  } catch {
    return null;
  }
}

export function loadSession(): AuthSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed.username || !parsed.token) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveSession(session: AuthSession): void {
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  window.localStorage.removeItem(SESSION_KEY);
  clearSessionPushToken();
}

export function loadSessionPushToken(): string {
  if (typeof window === "undefined") return "";
  return window.sessionStorage.getItem(PUSH_TOKEN_SESSION_KEY)?.trim() || "";
}

export function saveSessionPushToken(token: string): void {
  if (typeof window === "undefined") return;
  const t = token.trim();
  if (t) window.sessionStorage.setItem(PUSH_TOKEN_SESSION_KEY, t);
  else window.sessionStorage.removeItem(PUSH_TOKEN_SESSION_KEY);
}

export function clearSessionPushToken(): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(PUSH_TOKEN_SESSION_KEY);
}

export function hasEncryptedPushCredential(config: AuthConfig | null): boolean {
  return Boolean(config?.push?.ct && config.push.iv && config.push.tag);
}

/**
 * Decrypt the Actions-baked GitHub push token using the vault password.
 * Key must match scripts/write-auth-config.mjs (`push-v1\\nuser\\npass\\nsalt`).
 */
export async function unlockPushCredential(
  config: AuthConfig,
  username: string,
  password: string,
): Promise<string | null> {
  if (!config.push) return null;
  if (username.trim() !== config.username) return null;
  const loginHash = await hashCredentials(username, password, config.salt);
  if (loginHash !== config.hash) return null;

  const keyBytes = await sha256Bytes(
    `push-v1\n${username.trim()}\n${password}\n${config.salt}`,
  );
  const key = await crypto.subtle.importKey(
    "raw",
    asBufferSource(keyBytes),
    { name: "AES-GCM" },
    false,
    ["decrypt"],
  );
  const iv = hexToBytes(config.push.iv);
  const tag = hexToBytes(config.push.tag);
  const ct = hexToBytes(config.push.ct);
  const combined = new Uint8Array(ct.length + tag.length);
  combined.set(ct, 0);
  combined.set(tag, ct.length);

  try {
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: asBufferSource(iv) },
      key,
      asBufferSource(combined),
    );
    const token = new TextDecoder().decode(plain).trim();
    return token || null;
  } catch {
    return null;
  }
}

export async function verifyLogin(
  config: AuthConfig,
  username: string,
  password: string,
): Promise<AuthSession | null> {
  if (username.trim() !== config.username) return null;
  const token = await hashCredentials(username, password, config.salt);
  if (token !== config.hash) return null;
  return { username: config.username, token };
}

export function sessionMatchesConfig(
  session: AuthSession | null,
  config: AuthConfig | null,
): boolean {
  if (!session || !config) return false;
  return (
    session.username === config.username && session.token === config.hash
  );
}
