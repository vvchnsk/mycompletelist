import type { SearchResult } from "./types";

/**
 * Browser-safe OMDb search (CORS *). Requires NEXT_PUBLIC_OMDB_API_KEY at build time.
 * The key is visible in the static bundle — use a free personal OMDb key only.
 */

/** Accept a bare key, `apikey=…`, or a pasted OMDb example URL. */
export function normalizeOmdbApiKey(raw: string | undefined | null): string {
  let value = (raw || "").trim().replace(/^['"]|['"]$/g, "");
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

export function publicOmdbApiKey(): string {
  return normalizeOmdbApiKey(process.env.NEXT_PUBLIC_OMDB_API_KEY);
}

function omdbFailureMessage(
  status: number,
  error?: string,
): string | null {
  const text = (error || "").trim();
  if (/invalid api key/i.test(text) || /no api key/i.test(text)) {
    return "OMDb rejected the API key. Put only the key in GitHub secret OMDB_API_KEY (not the example URL from the docs), then re-run Sync accounts & GitHub Pages.";
  }
  if (/limit/i.test(text)) {
    return "OMDb daily request limit reached. Try again tomorrow, or use a personal OMDb key.";
  }
  if (status === 401 || status === 403) {
    return `OMDb request failed (${status}${text ? `: ${text}` : ""}).`;
  }
  return null;
}

export async function searchOmdbClient(
  query: string,
  kind: "film" | "series",
): Promise<SearchResult[]> {
  const apiKey = publicOmdbApiKey();
  if (!apiKey) return [];

  const type = kind === "film" ? "movie" : "series";
  const url = `https://www.omdbapi.com/?apikey=${encodeURIComponent(apiKey)}&type=${type}&s=${encodeURIComponent(query)}`;
  const res = await fetch(url, {
    mode: "cors",
    credentials: "omit",
    headers: { Accept: "application/json" },
  });
  const data = (await res.json().catch(() => ({}))) as {
    Response?: string;
    Search?: Array<{
      Title: string;
      Year: string;
      imdbID: string;
      Type: string;
      Poster: string;
    }>;
    Error?: string;
  };

  const failure = omdbFailureMessage(res.status, data.Error);
  if (failure) throw new Error(failure);
  if (!res.ok) throw new Error(`OMDb ${res.status}`);
  if (data.Response === "False" || !data.Search?.length) return [];

  return data.Search.slice(0, 12).map((hit) => ({
    id: hit.imdbID,
    kind,
    title: hit.Title,
    year: hit.Year,
    image: hit.Poster && hit.Poster !== "N/A" ? hit.Poster : undefined,
    subtitle: hit.Type,
    url: `https://www.imdb.com/title/${hit.imdbID}/`,
  }));
}

export function hasPublicOmdbKey(): boolean {
  return Boolean(publicOmdbApiKey());
}
