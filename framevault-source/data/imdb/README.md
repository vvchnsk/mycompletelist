# IMDb export

IMDb does **not** offer a public API for your personal ratings or watchlist.

## How to sync your account

1. Sign in at [imdb.com](https://www.imdb.com)
2. Open your ratings (or watchlist) → use IMDb’s **Export** / download CSV
3. Save the file here as `ratings.csv` (or update `imdbCsv` in `data/accounts.json`)
4. Commit and push, or let the GitHub Action pick it up on the next sync

Typical columns Framevault expects: `Const` (tt… id), `Title`, `Year`, `Title Type`, `Your Rating`, and optionally `URL` / `Genres`.
