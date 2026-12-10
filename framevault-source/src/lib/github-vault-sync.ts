import { loadSessionPushToken } from "./auth";
import type { LibraryItem, SyncedLibraryFile } from "./types";
import { mergeLifetimeLibraries } from "./vault";

const TOKEN_KEY = "framevault-github-token-v1";
const LAST_PUSH_KEY = "framevault-github-last-push-day-v1";
const REPO_KEY = "framevault-github-repo-v1";

const DEFAULT_REPO = "vvchnsk/mycompletelist";
const LIBRARY_PATH = "framevault-source/public/data/library.json";

function todayKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function loadGithubToken(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(TOKEN_KEY)?.trim() || "";
}

export function saveGithubToken(token: string): void {
  if (typeof window === "undefined") return;
  const t = token.trim();
  if (t) window.localStorage.setItem(TOKEN_KEY, t);
  else window.localStorage.removeItem(TOKEN_KEY);
}

/** Prefer session token unlocked at vault login; fall back to optional pasted PAT. */
export function resolveWriteToken(explicit?: string): string {
  return (
    explicit?.trim() ||
    loadSessionPushToken() ||
    loadGithubToken() ||
    ""
  );
}

export function loadGithubRepo(): string {
  if (typeof window === "undefined") return DEFAULT_REPO;
  return window.localStorage.getItem(REPO_KEY)?.trim() || DEFAULT_REPO;
}

export function saveGithubRepo(repo: string): void {
  if (typeof window === "undefined") return;
  const r = repo.trim() || DEFAULT_REPO;
  window.localStorage.setItem(REPO_KEY, r);
}

export function lastGithubPushDay(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(LAST_PUSH_KEY);
}

function markPushedToday(): void {
  window.localStorage.setItem(LAST_PUSH_KEY, todayKey());
}

export function githubPushDueToday(): boolean {
  return lastGithubPushDay() !== todayKey();
}

async function ghJson<T>(
  url: string,
  token: string,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`GitHub ${res.status}: ${text.slice(0, 200) || res.statusText}`);
  }
  return (await res.json()) as T;
}

function encodeBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

function decodeBase64Utf8(b64: string): string {
  const binary = atob(b64.replace(/\n/g, ""));
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/**
 * Merge this browser's collection into GitHub library.json + dated backup.
 * Token: session unlock from vault login (BACKUP_PUSH_TOKEN secret) or optional pasted PAT.
 */
export async function pushLibraryToGithub(
  items: LibraryItem[],
  options?: { force?: boolean; token?: string },
): Promise<{ pushed: boolean; message: string; sha?: string; count?: number }> {
  const token = resolveWriteToken(options?.token);
  if (!token) {
    return {
      pushed: false,
      message:
        "GitHub write not unlocked. Log in again (to decrypt Export credentials), or add Actions secret BACKUP_PUSH_TOKEN and re-run the workflow.",
    };
  }
  if (!options?.force && !githubPushDueToday()) {
    return {
      pushed: false,
      message: `Already saved to GitHub today (${todayKey()}).`,
    };
  }

  const repo = loadGithubRepo();
  const [owner, name] = repo.split("/");
  if (!owner || !name) {
    return { pushed: false, message: "Invalid GitHub repo (use owner/name)." };
  }

  const contentsUrl = `https://api.github.com/repos/${owner}/${name}/contents/${LIBRARY_PATH}`;
  let sha: string | undefined;
  let remoteItems: LibraryItem[] = [];
  let remoteMeta: Partial<SyncedLibraryFile> = {};

  try {
    const file = await ghJson<{
      sha: string;
      content: string;
      encoding: string;
    }>(contentsUrl, token);
    sha = file.sha;
    const raw = decodeBase64Utf8(file.content);
    const parsed = JSON.parse(raw) as SyncedLibraryFile;
    remoteItems = Array.isArray(parsed.items) ? parsed.items : [];
    remoteMeta = parsed;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (!msg.includes("404")) throw error;
  }

  const merged = mergeLifetimeLibraries(remoteItems, items);
  const day = todayKey();
  const payload: SyncedLibraryFile = {
    syncedAt: new Date().toISOString(),
    accounts: {
      malUsername: remoteMeta.accounts?.malUsername ?? null,
      imdbCsv: remoteMeta.accounts?.imdbCsv ?? "data/imdb/ratings.csv",
    },
    count: merged.length,
    items: merged,
  };
  const body = JSON.stringify(payload, null, 2) + "\n";

  const put = await ghJson<{ content?: { sha?: string } }>(contentsUrl, token, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: `chore: vault export ${day} [skip ci]`,
      content: encodeBase64Utf8(body),
      sha,
      branch: "main",
    }),
  });

  const backupPaths = [
    `framevault-source/data/backups/library-${day}.json`,
    `framevault-source/public/data/backups/library-${day}.json`,
  ];
  for (const path of backupPaths) {
    try {
      const url = `https://api.github.com/repos/${owner}/${name}/contents/${path}`;
      let backupSha: string | undefined;
      try {
        const existing = await ghJson<{ sha: string }>(url, token);
        backupSha = existing.sha;
      } catch {
        backupSha = undefined;
      }
      await ghJson(url, token, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: `chore: dated vault export ${day} [skip ci]`,
          content: encodeBase64Utf8(body),
          sha: backupSha,
          branch: "main",
        }),
      });
    } catch {
      // non-fatal
    }
  }

  markPushedToday();
  return {
    pushed: true,
    message: `Exported ${merged.length} titles to GitHub (${repo}). Other devices: Reload sync.`,
    sha: put.content?.sha,
    count: merged.length,
  };
}
