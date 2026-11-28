import { assetPath } from "./synced";

const SESSION_KEY = "framevault-auth-session-v1";

export interface AuthConfig {
  username: string;
  /** Hex SHA-256 of `${username}\n${password}\n${salt}` */
  hash: string;
  salt: string;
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
    return {
      username: data.username,
      hash: data.hash,
      salt: data.salt,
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
