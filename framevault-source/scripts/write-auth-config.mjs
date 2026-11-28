#!/usr/bin/env node
/**
 * Writes public/data/auth.json from VAULT_USERNAME + VAULT_PASSWORD.
 * Hash = SHA-256(username + "\\n" + password + "\\n" + salt)
 * Never writes the raw password. Skip if env vars are empty.
 */
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outPath = join(root, "public", "data", "auth.json");

const username = (process.env.VAULT_USERNAME || "").trim();
const password = process.env.VAULT_PASSWORD || "";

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

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(
  outPath,
  JSON.stringify(
    {
      username,
      salt,
      hash,
      updatedAt: new Date().toISOString(),
    },
    null,
    2,
  ) + "\n",
);
console.log(`Auth: wrote ${outPath} for user “${username}”`);
