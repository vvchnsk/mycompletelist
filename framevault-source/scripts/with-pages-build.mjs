#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { existsSync, renameSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const apiDir = join(root, "src", "app", "api");
const stashDir = join(root, "src", "app", "_api_stash");

let stashed = false;
try {
  if (existsSync(apiDir)) {
    renameSync(apiDir, stashDir);
    stashed = true;
    console.log("Pages build: stashed API routes (unsupported in static export)");
  }
  const result = spawnSync("npx", ["next", "build"], {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, GITHUB_PAGES: "true" },
    shell: process.platform === "win32",
  });
  process.exitCode = result.status ?? 1;
} finally {
  if (stashed && existsSync(stashDir)) {
    renameSync(stashDir, apiDir);
    console.log("Pages build: restored API routes");
  }
}
