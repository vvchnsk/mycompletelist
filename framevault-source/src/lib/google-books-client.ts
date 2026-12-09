import type { BookSearchField, SearchResult } from "./types";

/**
 * Browser-safe Google Books search. Requires NEXT_PUBLIC_GOOGLE_BOOKS_API_KEY
 * at build time (Pages). Key is visible in the static bundle — restrict it in
 * Google Cloud to Books API + HTTP referrers for your Pages origin.
 */
export function hasPublicGoogleBooksKey(): boolean {
  return Boolean((process.env.NEXT_PUBLIC_GOOGLE_BOOKS_API_KEY || "").trim());
}

function googleBooksKey(): string {
  return (
    (process.env.NEXT_PUBLIC_GOOGLE_BOOKS_API_KEY || "").trim() ||
    (process.env.GOOGLE_BOOKS_API_KEY || "").trim()
  );
}

function buildQuery(query: string, field: BookSearchField): string {
  const q = query.trim();
  if (field === "title") return `intitle:${q}`;
  if (field === "author") return `inauthor:${q}`;
  return q;
}

interface GoogleVolume {
  id?: string;
  volumeInfo?: {
    title?: string;
    authors?: string[];
    publishedDate?: string;
    pageCount?: number;
    averageRating?: number;
    publisher?: string;
    infoLink?: string;
    canonicalVolumeLink?: string;
    imageLinks?: {
      thumbnail?: string;
      smallThumbnail?: string;
    };
  };
}

export async function searchGoogleBooks(
  query: string,
  field: BookSearchField = "any",
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  const apiKey = googleBooksKey();
  if (!apiKey) return [];

  const q = query.trim();
  if (!q) return [];

  const params = new URLSearchParams({
    q: buildQuery(q, field),
    maxResults: "12",
    printType: "books",
    key: apiKey,
  });

  const res = await fetch(
    `https://www.googleapis.com/books/v1/volumes?${params.toString()}`,
    {
      signal,
      mode: "cors",
      credentials: "omit",
      headers: { Accept: "application/json" },
    },
  );
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `Google Books ${res.status}${text ? `: ${text.slice(0, 120)}` : ""}`,
    );
  }

  const data = (await res.json()) as { items?: GoogleVolume[] };
  const out: SearchResult[] = [];
  for (const item of data.items ?? []) {
    const info = item.volumeInfo;
    if (!item.id || !info?.title?.trim()) continue;
    const authors = (info.authors ?? []).filter(Boolean);
    const image =
      info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail;
    const pages =
      info.pageCount && info.pageCount > 0
        ? Math.floor(info.pageCount)
        : undefined;
    out.push({
      id: `gb-${item.id}`,
      kind: "book",
      title: info.title.trim(),
      year: info.publishedDate
        ? String(info.publishedDate).slice(0, 4)
        : undefined,
      image: image ? image.replace("http://", "https://") : undefined,
      score:
        info.averageRating != null
          ? Number(info.averageRating.toFixed(1))
          : undefined,
      subtitle: [authors.slice(0, 3).join(", "), info.publisher]
        .filter(Boolean)
        .join(" · ") || "Book",
      url:
        info.infoLink ||
        info.canonicalVolumeLink ||
        `https://books.google.com/books?id=${item.id}`,
      progressTotal: pages,
      progressUnit: "pages",
    });
  }
  return out;
}
