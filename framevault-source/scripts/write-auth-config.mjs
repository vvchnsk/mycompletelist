#!/usr/bin/env node
/**
 * Writes public/data/auth.json from VAULT_USERNAME + VAULT_PASSWORD.
 * Hash = SHA-256(username + "\\n" + password + "\\n" + salt)
 * Never writes the raw password.
 *
 * Optional BACKUP_PUSH_TOKEN (or legacy GITHUB_PUSH_TOKEN) — fine-grained PAT,
 * Contents: Read/Write on this repo — is AES-256-GCM encrypted with a key
 * derived from the vault password and stored as `push` — never as plaintext.
 * After login, the browser decrypts it so Export can commit library.json
 * without pasting a PAT each time. (Actions forbids secret names starting
 * with GITHUB_.)
 */
import {
  createCipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outPath = join(root, "public", "data", "auth.json");

const username = (process.env.VAULT_USERNAME || "").trim();
const password = process.env.VAULT_PASSWORD || "";
const pushToken = (
  process.env.BACKUP_PUSH_TOKEN ||
  process.env.GITHUB_PUSH_TOKEN ||
  ""
).trim();

if (!username || !password) {
  console.log(
    "Auth: VAULT_USERNAME / VAULT_PASSWORD not set — leaving auth.json unchanged (edits unlocked if missing).",
  );
  process.exit(0);
}

let salt = randomBytes(16).toString("hex");
if (existsSync(outPath)) {
  try {
    const prev = JSON.parse(readFileSync(outPath, "utf8"));
    if (prev.salt && typeof prev.salt === "string") salt = prev.salt;
  } catch {
    /* new salt */
  }
}

const hash = createHash("sha256")
  .update(`${username}\n${password}\n${salt}`)
  .digest("hex");

const payload = {
  username,
  salt,
  hash,
  updatedAt: new Date().toISOString(),
};

if (pushToken) {
  // Same derivation as browser unlockPushCredential (auth.ts).
  const key = createHash("sha256")
    .update(`push-v1\n${username}\n${password}\n${salt}`)
    .digest();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(pushToken, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  payload.push = {
    v: 1,
    iv: iv.toString("hex"),
    tag: tag.toString("hex"),
    ct: ciphertext.toString("hex"),
  };
  console.log(
    "Auth: encrypted BACKUP_PUSH_TOKEN into auth.json (Export → GitHub).",
  );
} else {
  console.log(
    "Auth: BACKUP_PUSH_TOKEN not set — Export will download locally only until you add that secret.",
  );
}

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(payload, null, 2) + "\n");
console.log(`Auth: wrote ${outPath} for user “${username}”`);
