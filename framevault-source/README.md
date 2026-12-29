# Моя колекція (Framevault)

Personal shelf for **your** IMDb films, **your** MyAnimeList anime/manga, **Анімація** (Western/other animation via OMDb Animation genre + TVMaze), **books** (Open Library / optional Google Books), and **games** (RAWG).  
Runs **on GitHub**: Actions syncs MAL/IMDb into `library.json`, writes a **dated daily backup** (`data/backups/library-YYYY-MM-DD.json`), uploads a workflow artifact, and deploys Pages — all with the default `GITHUB_TOKEN`.

**Cross-device:** log in → **Export to GitHub** commits this browser’s full vault (`library.json` + dated backup). Other devices use **Reload sync**. One-time setup: Actions secret `BACKUP_PUSH_TOKEN` (encrypted into the site with your vault password — you do **not** paste a PAT in the UI after that).

**Book tags** (books only): паперова · електронна · аудіо. Media tags (only me / з Коханою) stay for film/anime/manga/анімація.  
**Game tags:** console dropdown (PSP · PS3 · PS4 · Switch · iOS · PC) + multi store (Steam · GOG · Nintendo · Epic · піратка).  
**Game statuses:** закинув · пройшов · платина (platinum row/tile fill) · хочу пройти.

### Optional: live film / TV search on Pages

GitHub Pages has **no server API**. For live Films search, add repo secret **`OMDB_API_KEY`** (free at [omdbapi.com](https://www.omdbapi.com/apikey.aspx)). Paste **only the key** (the short code from the activation email) — not the example request URL from the OMDb docs. The Pages build also injects it as `NEXT_PUBLIC_OMDB_API_KEY` so the browser can call OMDb directly. TV series also fall back to **TVMaze** (no key). Without OMDb, Films stay on a small demo catalog (or Add manually / IMDb CSV sync). After changing the secret, re-run **Sync accounts & GitHub Pages**.

### Optional: Google Books (alongside Open Library)

Books always work via **Open Library** (no key). To prefer **Google Books** when searching:

1. Open [Google Cloud Console](https://console.cloud.google.com/) → create/select a project.
2. **APIs & Services** → **Library** → enable **Books API**.
3. **Credentials** → **Create credentials** → **API key**.
4. Restrict the key: Application restrictions → **HTTP referrers** → add  
   `https://vvchnsk.github.io/*` and `https://vvchnsk.github.io/mycompletelist/*`  
   API restrictions → **Books API** only.
5. GitHub repo → **Settings** → **Secrets and variables** → **Actions** → secret name **`GOOGLE_BOOKS_API_KEY`** (paste the key value there — never in chat).
6. Re-run workflow **Sync accounts & GitHub Pages**.

The build injects it as `NEXT_PUBLIC_GOOGLE_BOOKS_API_KEY` for the static site. With the key present, book search tries Google Books first, then Open Library.

### Optional: games (RAWG)

GitHub Pages has **no server API**. For live Games search:

1. Create a free API key at [rawg.io/apidocs](https://rawg.io/apidocs) (sign in → get key).
2. GitHub repo → **Settings** → **Secrets and variables** → **Actions** → secret name **`RAWG_API_KEY`** (never paste the key in chat).
3. Re-run workflow **Sync accounts & GitHub Pages**.

The build injects it as `NEXT_PUBLIC_RAWG_API_KEY`. Pages that show RAWG data include a link back to [RAWG](https://rawg.io) (required by their terms). Without the key, use **Add manually** for games.

### Анімація vs Anime

| Tab | Source | Use for |
| --- | --- | --- |
| **Anime** | AniList / MAL sync | Japanese anime on MyAnimeList |
| **Анімація** | OMDb `Genre: Animation` (needs `OMDB_API_KEY`) + TVMaze Animation | Western / other animation (Arcane, Pixar, etc.) |

---

## Step-by-step setup (from scratch)

### 0. What you need

- A GitHub account
- A MyAnimeList account (list should be **public**, or use a MAL API client id)
- An IMDb account (only if you want films from your ratings/watchlist)
- About 15 minutes

---

### 1. Put this project on GitHub

1. In Cursor, create a GitHub repo for this project (use **Create repo** if you don’t have one yet).
2. Confirm the code is on the `main` branch and pushed.
3. Open the repo on github.com.

---

### 2. Turn on GitHub Pages

1. Repo → **Settings** → **Pages**
2. Under **Build and deployment** → **Source**, choose **GitHub Actions**
3. Save (you don’t pick a branch — Actions will deploy)

---

### 3. Lock edits so only you can change the vault (required for exclusive edit)

Anyone can **view** a public Pages site. Edits are locked until **you** set a login that only exists as GitHub secrets (nobody on the internet can create an account):

1. Repo → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**
2. Add:
   - `VAULT_USERNAME` — your private login (e.g. `whoop`)
   - `VAULT_PASSWORD` — a strong password only you know
   - `BACKUP_PUSH_TOKEN` — fine-grained PAT with **Contents: Read and Write** on **this repo only** (enables **Export to GitHub** after login; never paste it in chat). Name cannot start with `GITHUB_` — Actions reserves that prefix.
3. Re-run **Sync accounts & GitHub Pages**

The build writes a password **hash** into `auth.json` (never the raw password). If `BACKUP_PUSH_TOKEN` is set, it is **encrypted** with your vault password and stored alongside the hash — plaintext never ships to Pages. Use **Log in to edit** on any device; then **Export to GitHub** merges this browser’s vault into the repo.

If vault username/password secrets are missing, **nobody** can edit (including you) until you add them. Without `BACKUP_PUSH_TOKEN`, Export still downloads a local JSON file but cannot commit to GitHub.

### 4. Connect your MyAnimeList account

Pick **one** of these:

#### Option A — recommended (official MAL API)

1. Open [myanimelist.net/apiconfig](https://myanimelist.net/apiconfig) while logged in.
2. Create an API client → copy the **Client ID**.
3. In your GitHub repo → **Settings** → **Secrets and variables** → **Actions**:
   - **Secrets** → **New repository secret**
     - Name: `MAL_CLIENT_ID`
     - Value: your Client ID
   - **Variables** → **New repository variable**
     - Name: `MAL_USERNAME`
     - Value: your MAL username (example: `yourname`)

#### Option B — username only (no client id)

1. Make sure your MAL anime/manga lists are **public**.
2. Set repo variable `MAL_USERNAME` as above  
   **or** edit `data/accounts.json` and set:

```json
{
  "malUsername": "yourname",
  "imdbCsv": "data/imdb/ratings.csv"
}
```

3. Commit and push if you edited the file.

---

### 4. Connect your IMDb list (CSV export)

IMDb has **no** official API for your personal list. You export once (and re-export when you want updates).

1. Sign in at [imdb.com](https://www.imdb.com).
2. Open your **Ratings** (or Watchlist) page.
3. Use IMDb’s **Export** / download CSV.
4. Rename the file to `ratings.csv`.
5. Put it in this repo at:

```text
data/imdb/ratings.csv
```

6. Commit and push:

```bash
git add data/imdb/ratings.csv
git commit -m "Add my IMDb ratings export"
git push
```

(A sample file lives at `data/imdb/ratings.sample.csv` if you want to see the expected shape.)

---

### 5. Run the sync + deploy workflow

1. Repo → **Actions**
2. Open **Sync accounts & GitHub Pages**
3. Click **Run workflow** → **Run workflow**
4. Wait until it finishes green.

What it does:

- Pulls **your** MAL username’s anime + manga
- Imports **your** `data/imdb/ratings.csv` films
- Writes `public/data/library.json` (lifetime vault on GitHub)
- Saves a **dated backup** under `data/backups/library-YYYY-MM-DD.json` (+ public mirror) and uploads an Actions **artifact** (90-day retention)
- Builds the static site and publishes to GitHub Pages

It also runs on a **daily schedule** (~08:00 and ~20:00 Europe/Kyiv), and when you push to `main`.

---

### 6. Open your live site

After the first successful deploy:

```text
https://<your-github-username>.github.io/<your-repo-name>/
```

Example: user `alex`, repo `framevault` → `https://alex.github.io/framevault/`

On the site you should see:

- **Add** (home) — search and Track titles (incl. **Анімація** + **Games**); no vault list on the front page
- **Vault** — lifetime list with **List / Tiles** toggle, sort, filters, ratings, and tags
- **Tiles** — poster in a frame; title + progress only under the poster (no comments); green fill when completed/пройшов; platinum fill for **платина**
- Clickable **Films / Series / Anime / Анімація / Manga / Books / Games** stats open that slice of the vault
- Ratings from MAL/IMDb sync, plus your own scores and tags
- Covers filled during sync (IMDb suggestion / TVMaze; optional `OMDB_API_KEY` secret)

---

### 7. Keep it updated

| Change | What to do |
| --- | --- |
| New anime/manga on MAL | Wait for daily sync, or **Actions → Run workflow** |
| New IMDb ratings | Re-export CSV → replace `data/imdb/ratings.csv` → push (or run workflow) |
| Switch MAL user | Change `MAL_USERNAME` (or `data/accounts.json`) → run workflow |

### What is backed up automatically vs only in the browser

| Data | Automatic GitHub backup (Actions) | After login → Export to GitHub |
| --- | --- | --- |
| MAL anime/manga + IMDb CSV already in `library.json` | Yes — scheduled/manual workflow | Also refreshed when you Export |
| Dated `library-YYYY-MM-DD.json` + Actions artifact | Yes | Export writes today’s dated backup too |
| Books / tags / notes / scores only on this device | No until Export | **Export to GitHub** merges them into the repo |

Other device: open the site → log in if you need to edit → **Reload sync** to pull the vault you exported from elsewhere.

**Manual add:** use **Add manually** for anything not on your synced MAL/IMDb lists (including TV series and анімація).  
**Progress:** TV series, anime, анімація, manga, and books show progress counters. Synced MAL progress is imported when available; you can edit it anytime. IMDb CSV rows typed as TV series import as **TV series** with episode tracking.  
**Covers:** IMDb CSV has no posters — sync looks them up automatically. The browser also fills missing covers after load.

### 8. Lifetime vault (not a 90-day window)

Framevault is an **append-only lifetime vault**:

- Once a title is imported or Tracked, it **stays forever**
- If you delete it on MyAnimeList or drop it from an IMDb CSV, the next sync **keeps it** in your vault and marks it “Kept after source delete”
- **Completed** is never downgraded by sync
- Only the trash button (with confirm) removes a title from *your* vault

Daily copies are dated archives of that vault — they are **not** an expiry policy:

| Where | What |
| --- | --- |
| **Vault (`library.json`)** | Permanent list on GitHub of every title ever synced/pushed |
| **Actions daily backup** | `data/backups/library-YYYY-MM-DD.json` + workflow artifact (no browser PAT) |
| **Export to GitHub** | After login: commits this browser’s full vault + downloads a local JSON safety copy |
| **Daily copy (browser)** | Local-only dated snapshot stored in this browser |

---

## Optional: try it on your computer first

```bash
npm install

# optional: copy env and fill MAL / OMDb values
cp .env.example .env.local

# put your CSV at data/imdb/ratings.csv, set MAL_USERNAME
npm run sync
npm run dev
```

Open [http://localhost:3847](http://localhost:3847).

---

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Pages 404 | Wait for the workflow; confirm **Settings → Pages → Source = GitHub Actions** |
| MAL list empty | Username typo; list not public; or missing/invalid `MAL_CLIENT_ID` |
| No films | Missing `data/imdb/ratings.csv`, or CSV columns don’t include `Const` + `Title` |
| Workflow can’t push | Ensure default `GITHUB_TOKEN` can write (repo Settings → Actions → General → Workflow permissions → Read and write) |
| Wrong site path | Project sites use `/<repo-name>/` in the URL — open that exact path |

---

## Privacy

- Only the MAL user **you** configure and the IMDb CSV **you** commit are synced.
- On a **public** repo + public Pages, `library.json` is visible to anyone. Use a private repo if that matters (Pages for private repos needs a paid GitHub plan).

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Local app (with API search) |
| `npm run sync` | Build `public/data/library.json` from your accounts |
| `npm run build:pages` | Static export (what Actions deploys) |
| `npm run lint` | ESLint |
