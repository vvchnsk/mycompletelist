#!/usr/bin/env node
/**
 * Sync selected accounts into public/data/library.json
 *
 * Sources:
 * - MyAnimeList: official API (MAL_CLIENT_ID + username) or Jikan fallback
 * - IMDb: CSV export placed under data/imdb/ (no personal-list API exists)
 *
 * Env:
 *   MAL_USERNAME       overrides data/accounts.json
 *   MAL_CLIENT_ID      official MAL API client id (GitHub secret)
 *   SKIP_MAL=1         skip anime/manga sync
 *   SKIP_IMDB=1        skip IMDb CSV
 */

import { createReadStream } from "node:fs";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const accountsPath = join(root, "data", "accounts.json");
const outPath = join(root, "public", "data", "library.json");

const MAL_STATUS = {
  watching: "watching",
  completed: "completed",
  on_hold: "on_hold",
  dropped: "dropped",
  plan_to_watch: "plan",
};

function loadAccounts() {
  const raw = JSON.parse(readFileSync(accountsPath, "utf8"));
  return {
    malUsername: (process.env.MAL_USERNAME || raw.malUsername || "").trim(),
    imdbCsv: (raw.imdbCsv || "data/imdb/ratings.csv").trim(),
  };
}

function nowIso() {
  return new Date().toISOString();
}

async function fetchJson(url, init) {
  const res = await fetch(url, init);
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`${res.status} ${url} ${body.slice(0, 180)}`);
  }
  return res.json();
}

async function syncMalOfficial(username, clientId, kind) {
  const items = [];
  const fields =
    kind === "anime"
      ? "list_status,mean,main_picture,media_type,start_season,start_date,num_episodes,alternative_titles"
      : "list_status,mean,main_picture,media_type,start_date,num_chapters,num_volumes,alternative_titles";
  // nsfw=true so R+/H titles on the list are not silently dropped.
  let url = `https://api.myanimelist.net/v2/users/${encodeURIComponent(username)}/${kind}list?limit=100&nsfw=true&fields=${fields}&sort=list_updated_at`;

  while (url) {
    const data = await fetchJson(url, {
      headers: { "X-MAL-CLIENT-ID": clientId },
    });
    for (const row of data.data ?? []) {
      const node = row.node;
      const status = MAL_STATUS[row.list_status?.status] ?? "plan";
      const score = row.list_status?.score;
      const year =
        node.start_season?.year ||
        (node.start_date ? String(node.start_date).slice(0, 4) : undefined);
      const isAnime = kind === "anime";
      const progressTotal = isAnime
        ? node.num_episodes || undefined
        : node.num_chapters || undefined;
      const progressCurrent = isAnime
        ? row.list_status?.num_episodes_watched
        : row.list_status?.num_chapters_read;
      const english =
        node.alternative_titles?.en?.trim() ||
        node.alternative_titles?.english?.trim() ||
        "";
      items.push({
        id: String(node.id),
        kind: isAnime ? "anime" : "manga",
        title: english || node.title,
        year: year ? String(year) : undefined,
        image: node.main_picture?.medium || node.main_picture?.large,
        score: node.mean ?? undefined,
        subtitle: node.media_type ?? kind,
        url: `https://myanimelist.net/${kind}/${node.id}`,
        status,
        rating: score && score > 0 ? score : undefined,
        progressCurrent:
          typeof progressCurrent === "number" ? progressCurrent : undefined,
        progressTotal:
          typeof progressTotal === "number" && progressTotal > 0
            ? progressTotal
            : undefined,
        progressUnit: isAnime ? "episodes" : "chapters",
        source: "mal",
        account: username,
        addedAt: nowIso(),
        updatedAt: nowIso(),
      });
    }
    url = data.paging?.next ?? null;
  }
  return items;
}

async function syncMalJikan(username, kind) {
  const items = [];
  let page = 1;
  while (page <= 20) {
    const data = await fetchJson(
      `https://api.jikan.moe/v4/users/${encodeURIComponent(username)}/${kind}list?page=${page}&limit=100`,
    );
    const rows = data.data ?? [];
    if (!rows.length) break;
    for (const row of rows) {
      const entry = row.entry ?? row;
      const statusRaw = String(row.status || row.watching_status || "plan_to_watch")
        .toLowerCase()
        .replace(/\s+/g, "_");
      const status = MAL_STATUS[statusRaw] ?? "plan";
      const score = row.score ?? row.rating;
      const isAnime = kind === "anime";
      const progressCurrent = isAnime
        ? row.watched_episodes ?? row.episodes_watched
        : row.read_chapters ?? row.chapters_read;
      const progressTotal = isAnime
        ? entry.episodes
        : entry.chapters;
      items.push({
        id: String(entry.mal_id),
        kind: isAnime ? "anime" : "manga",
        title:
          entry.title_english?.trim() ||
          entry.title_english ||
          entry.title,
        year: entry.year ? String(entry.year) : undefined,
        image: entry.images?.jpg?.image_url,
        score: entry.score ?? undefined,
        subtitle: entry.type ?? kind,
        url: entry.url ?? `https://myanimelist.net/${kind}/${entry.mal_id}`,
        status,
        rating: score && score > 0 ? Number(score) : undefined,
        progressCurrent:
          typeof progressCurrent === "number" ? progressCurrent : undefined,
        progressTotal:
          typeof progressTotal === "number" && progressTotal > 0
            ? progressTotal
            : undefined,
        progressUnit: isAnime ? "episodes" : "chapters",
        source: "mal",
        account: username,
        addedAt: nowIso(),
        updatedAt: nowIso(),
      });
    }
    if (!data.pagination?.has_next_page) break;
    page += 1;
    await new Promise((r) => setTimeout(r, 800));
  }
  return items;
}

async function syncMal(username) {
  if (!username) {
    console.log("MAL: no username configured — skipping");
    return { items: [], okKinds: [] };
  }

  const clientId = (process.env.MAL_CLIENT_ID || "").trim();
  const kinds = ["anime", "manga"];
  const all = [];
  const okKinds = [];

  for (const kind of kinds) {
    try {
      let batch = [];
      if (clientId) {
        console.log(`MAL: fetching ${kind} via official API for ${username}`);
        batch = await syncMalOfficial(username, clientId, kind);
      } else {
        console.log(`MAL: fetching ${kind} via Jikan for ${username}`);
        batch = await syncMalJikan(username, kind);
      }
      all.push(...batch);
      okKinds.push(kind === "anime" ? "anime" : "manga");
    } catch (error) {
      console.warn(`MAL ${kind} failed:`, error.message);
      if (clientId) {
        try {
          console.log(`MAL: retrying ${kind} via Jikan`);
          const batch = await syncMalJikan(username, kind);
          all.push(...batch);
          okKinds.push(kind === "anime" ? "anime" : "manga");
        } catch (err2) {
          console.warn(`MAL Jikan ${kind} failed:`, err2.message);
        }
      }
    }
  }

  console.log(`MAL: ${all.length} titles for ${username} (ok: ${okKinds.join(", ") || "none"})`);
  return { items: all, okKinds };
}

function parseCsvLine(line) {
  const cells = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      cells.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  cells.push(cur);
  return cells;
}

async function syncImdb(csvRelPath) {
  const csvPath = join(root, csvRelPath);
  if (!existsSync(csvPath)) {
    console.log(`IMDb: no CSV at ${csvRelPath} — skipping`);
    return [];
  }

  const rl = createInterface({
    input: createReadStream(csvPath, { encoding: "utf8" }),
    crlfDelay: Infinity,
  });

  let headers = null;
  const items = [];

  for await (const line of rl) {
    if (!line.trim()) continue;
    const cells = parseCsvLine(line);
    if (!headers) {
      headers = cells.map((h) => h.replace(/^\uFEFF/, "").trim());
      continue;
    }
    const row = Object.fromEntries(headers.map((h, i) => [h, cells[i] ?? ""]));
    const id = (row.Const || row.const || row.IMDbID || "").trim();
    const title = (row.Title || row.title || "").trim();
    if (!id || !title) continue;

    const titleType = (row["Title Type"] || row.TitleType || "").toLowerCase();
    const isTv =
      titleType.includes("tvseries") ||
      titleType.includes("tv series") ||
      titleType.includes("tvmini") ||
      titleType.includes("tv mini") ||
      titleType.includes("tv episode") ||
      titleType === "series";
    const isMovie =
      !titleType ||
      titleType.includes("movie") ||
      titleType.includes("short") ||
      titleType.includes("video");
    if (titleType && !isTv && !isMovie) {
      if (
        titleType.includes("video game") ||
        titleType.includes("podcast") ||
        titleType.includes("music")
      ) {
        continue;
      }
    }

    const yourRating = Number.parseInt(row["Your Rating"] || row.Rating || "", 10);
    const imdbRating = Number.parseFloat(row["IMDb Rating"] || "");
    const year = (row.Year || "").trim();
    const genres = (row.Genres || row.Genre || "").trim();
    const url = (row.URL || `https://www.imdb.com/title/${id}/`).trim();
    const kind = isTv ? "series" : "film";

    items.push({
      id,
      kind,
      title,
      year: year || undefined,
      score: Number.isFinite(imdbRating) ? imdbRating : undefined,
      subtitle: genres || titleType || (isTv ? "TV series" : "Film"),
      url,
      status: Number.isFinite(yourRating) ? "completed" : "plan",
      rating: Number.isFinite(yourRating) ? yourRating : undefined,
      progressCurrent: isTv ? 0 : undefined,
      progressUnit: isTv ? "episodes" : undefined,
      source: "imdb",
      account: "imdb-csv",
      addedAt: nowIso(),
      updatedAt: nowIso(),
    });
  }

  console.log(`IMDb: ${items.length} titles from ${csvRelPath}`);
  return items;
}

function normalizePoster(url) {
  if (url.includes("m.media-amazon.com") && url.includes("._V1_")) {
    return url
      .replace(/\._V1_[^.]+\.jpg/i, "._V1_SX300.jpg")
      .replace(/\._V1_\.jpg/i, "._V1_SX300.jpg");
  }
  return url;
}

async function imdbSuggestionCover(imdbId) {
  if (!/^tt\d+$/i.test(imdbId)) return undefined;
  const letter = imdbId[0].toLowerCase();
  try {
    const data = await fetchJson(
      `https://v3.sg.media-imdb.com/suggestion/${letter}/${imdbId}.json`,
    );
    const hit = (data.d ?? []).find((row) => row.id === imdbId);
    if (!hit?.i) return undefined;
    const imageUrl = typeof hit.i === "string" ? hit.i : hit.i.imageUrl;
    return imageUrl ? normalizePoster(imageUrl) : undefined;
  } catch {
    return undefined;
  }
}

async function tvmazeCover(imdbId) {
  if (!/^tt\d+$/i.test(imdbId)) return undefined;
  try {
    const data = await fetchJson(
      `https://api.tvmaze.com/lookup/shows?imdb=${encodeURIComponent(imdbId)}`,
    );
    return data.image?.medium || data.image?.original || undefined;
  } catch {
    return undefined;
  }
}

/** Accept a bare OMDb key or a pasted docs/example URL. */
function normalizeOmdbApiKey(raw) {
  let value = String(raw || "")
    .trim()
    .replace(/^['"]|['"]$/g, "");
  if (!value) return "";
  const fromQuery = value.match(/[?&]apikey=([^&\s#]+)/i);
  if (fromQuery?.[1]) {
    try {
      value = decodeURIComponent(fromQuery[1]).trim();
    } catch {
      value = fromQuery[1].trim();
    }
  } else if (/^apikey=/i.test(value)) {
    value = value.replace(/^apikey=/i, "").trim();
  }
  if (/^https?:\/\//i.test(value) || /omdbapi\.com/i.test(value)) return "";
  return value;
}

async function omdbCover(imdbId, apiKey) {
  if (!apiKey || !/^tt\d+$/i.test(imdbId)) return undefined;
  try {
    const data = await fetchJson(
      `https://www.omdbapi.com/?i=${encodeURIComponent(imdbId)}&apikey=${encodeURIComponent(apiKey)}`,
    );
    if (data.Poster && data.Poster !== "N/A") return data.Poster;
  } catch {
    /* ignore */
  }
  return undefined;
}

async function resolveCoverForItem(item, omdbKey) {
  if (item.image) return item.image;
  if (item.id?.startsWith("tt")) {
    const fromImdb = await imdbSuggestionCover(item.id);
    if (fromImdb) return fromImdb;
    if (item.kind === "series") {
      const fromTv = await tvmazeCover(item.id);
      if (fromTv) return fromTv;
    }
    const fromOmdb = await omdbCover(item.id, omdbKey);
    if (fromOmdb) return fromOmdb;
  }
  return undefined;
}

/** Fill blank posters for IMDb CSV rows (and anything else missing art). */
async function enrichMissingCovers(items) {
  const omdbKey = normalizeOmdbApiKey(process.env.OMDB_API_KEY);
  const missing = items.filter((i) => !i.image);
  if (!missing.length) {
    console.log("Covers: all titles already have posters");
    return items;
  }

  console.log(`Covers: enriching ${missing.length} titles without posters…`);
  const map = new Map(items.map((i) => [`${i.kind}:${i.id}`, { ...i }]));
  const concurrency = 6;
  let cursor = 0;
  let filled = 0;

  async function worker() {
    while (cursor < missing.length) {
      const index = cursor++;
      const item = missing[index];
      const image = await resolveCoverForItem(item, omdbKey);
      if (image) {
        const key = `${item.kind}:${item.id}`;
        const prev = map.get(key);
        if (prev) map.set(key, { ...prev, image });
        filled += 1;
      }
      if (index % 40 === 39) {
        console.log(`Covers: ${index + 1}/${missing.length} checked (${filled} filled)`);
      }
      await new Promise((r) => setTimeout(r, 80));
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, missing.length) }, () => worker()),
  );
  console.log(`Covers: filled ${filled}/${missing.length}`);
  return [...map.values()];
}

function demoLibrary() {
  const t = nowIso();
  return [
    {
      id: "tt1375666",
      kind: "film",
      title: "Inception",
      year: "2010",
      score: 8.8,
      subtitle: "Action, Adventure, Sci-Fi",
      url: "https://www.imdb.com/title/tt1375666/",
      status: "completed",
      rating: 9,
      source: "demo",
      account: "sample",
      addedAt: t,
      updatedAt: t,
    },
    {
      id: "52991",
      kind: "anime",
      title: "Frieren: Beyond Journey's End",
      year: "2023",
      score: 9.3,
      subtitle: "TV",
      url: "https://myanimelist.net/anime/52991",
      status: "watching",
      rating: 10,
      source: "demo",
      account: "sample",
      addedAt: t,
      updatedAt: t,
    },
  ];
}

function loadExistingVault() {
  if (!existsSync(outPath)) return [];
  try {
    const raw = JSON.parse(readFileSync(outPath, "utf8"));
    return Array.isArray(raw.items) ? raw.items : [];
  } catch {
    return [];
  }
}

function keyOf(item) {
  return `${item.kind}:${item.id}`;
}

/**
 * Append-only vault: never drop titles that left MAL/IMDb.
 * Completed stays completed. Only kinds listed in okKinds may be marked removed.
 */
function mergeVaultSource(existing, incoming, source, okKinds) {
  const map = new Map(existing.map((item) => [keyOf(item), item]));
  if (!okKinds?.length) return [...map.values()];

  const okKindSet = new Set(okKinds);
  const incomingKeys = new Set();
  const stamp = nowIso();

  for (const item of incoming) {
    const key = keyOf(item);
    incomingKeys.add(key);
    const prev = map.get(key);
    if (!prev) {
      map.set(key, { ...item, source, removedFromSource: false });
      continue;
    }
    const status =
      prev.status === "completed" || item.status === "completed"
        ? "completed"
        : item.status;
    const canProgress = ["series", "anime", "manga", "book"].includes(
      prev.kind,
    );
    const progressCurrent = Math.max(
      prev.progressCurrent ?? 0,
      item.progressCurrent ?? 0,
    );
    const progressTotal =
      item.progressTotal || prev.progressTotal || undefined;
    const defaultUnit =
      prev.kind === "book"
        ? "pages"
        : prev.kind === "manga"
          ? "chapters"
          : "episodes";
    map.set(key, {
      ...prev,
      title: item.title || prev.title,
      year: item.year ?? prev.year,
      image: item.image ?? prev.image,
      score: item.score ?? prev.score,
      subtitle: item.subtitle ?? prev.subtitle,
      url: item.url ?? prev.url,
      source: prev.source ?? source,
      account: item.account ?? prev.account,
      status,
      rating: item.rating ?? prev.rating,
      progressCurrent: canProgress ? progressCurrent || undefined : undefined,
      progressTotal: canProgress ? progressTotal : undefined,
      progressUnit: canProgress
        ? item.progressUnit || prev.progressUnit || defaultUnit
        : undefined,
      removedFromSource: false,
      addedAt: prev.addedAt || item.addedAt,
      updatedAt: stamp,
    });
  }

  for (const [key, item] of map) {
    if (
      item.source === source &&
      okKindSet.has(item.kind) &&
      !incomingKeys.has(key)
    ) {
      map.set(key, { ...item, removedFromSource: true });
    }
  }

  return [...map.values()];
}

async function main() {
  const accounts = loadAccounts();
  let vault = loadExistingVault();
  let malIncoming = [];
  let malOkKinds = [];
  let imdbIncoming = [];
  let imdbOk = false;

  if (process.env.SKIP_MAL !== "1") {
    if (!accounts.malUsername) {
      console.log("MAL: username not set — leaving existing MAL titles untouched");
    } else {
      try {
        const mal = await syncMal(accounts.malUsername);
        malIncoming = mal.items;
        malOkKinds = mal.okKinds;
      } catch (error) {
        console.warn("MAL sync failed — keeping existing MAL titles:", error.message);
      }
    }
  }

  if (process.env.SKIP_IMDB !== "1") {
    const csvPath = join(root, accounts.imdbCsv);
    if (existsSync(csvPath)) {
      try {
        imdbIncoming = await syncImdb(accounts.imdbCsv);
        imdbOk = true;
      } catch (error) {
        console.warn("IMDb sync failed — keeping existing IMDb titles:", error.message);
      }
    } else {
      console.log("IMDb: no CSV — leaving existing IMDb titles untouched");
    }
  }

  if (malOkKinds.length) {
    vault = mergeVaultSource(vault, malIncoming, "mal", malOkKinds);
  }
  if (imdbOk) {
    vault = mergeVaultSource(vault, imdbIncoming, "imdb", ["film", "series"]);
  }

  if (!vault.length) {
    vault = demoLibrary();
    console.log("No account data yet — seeding sample titles so Pages still works");
  }

  vault = await enrichMissingCovers(vault);

  const finalItems = vault.sort((a, b) =>
    String(b.updatedAt).localeCompare(String(a.updatedAt)),
  );

  const payload = {
    syncedAt: nowIso(),
    accounts: {
      malUsername: accounts.malUsername || null,
      imdbCsv: accounts.imdbCsv,
    },
    count: finalItems.length,
    items: finalItems,
  };

  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, JSON.stringify(payload, null, 2) + "\n");
  console.log(`Wrote ${finalItems.length} items → ${outPath}`);

  // Daily dated copy under data/backups/ (kept in git by Actions)
  const day = nowIso().slice(0, 10);
  const backupDir = join(root, "data", "backups");
  const backupPath = join(backupDir, `library-${day}.json`);
  mkdirSync(backupDir, { recursive: true });
  writeFileSync(backupPath, JSON.stringify(payload, null, 2) + "\n");
  console.log(`Daily backup → ${backupPath}`);

  // Index of backups for the UI / Pages
  const files = readdirSync(backupDir)
    .filter((f) => /^library-\d{4}-\d{2}-\d{2}\.json$/.test(f))
    .sort()
    .reverse();
  const index = {
    updatedAt: nowIso(),
    backups: files.map((file) => ({
      date: file.slice("library-".length, -".json".length),
      file: `data/backups/${file}`,
      publicPath: `/data/backups/${file}`,
    })),
  };
  writeFileSync(
    join(backupDir, "index.json"),
    JSON.stringify(index, null, 2) + "\n",
  );
  mkdirSync(join(root, "public", "data", "backups"), { recursive: true });
  writeFileSync(
    join(root, "public", "data", "backups", "index.json"),
    JSON.stringify(index, null, 2) + "\n",
  );
  // Mirror today's backup into public so Pages can download it
  writeFileSync(
    join(root, "public", "data", "backups", `library-${day}.json`),
    JSON.stringify(payload, null, 2) + "\n",
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
