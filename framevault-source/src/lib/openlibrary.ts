import type { BookSearchField, SearchResult } from "./types";

const UA = "MoyaKolekciya/1.0 (personal collection; Open Library search)";

interface OpenLibraryDoc {
  key?: string;
  title?: string;
  author_name?: string[];
  first_publish_year?: number;
  cover_i?: number;
  edition_count?: number;
  number_of_pages_median?: number;
  publisher?: string[];
  language?: string[];
}

interface OpenLibrarySearchResponse {
  numFound?: number;
  docs?: OpenLibraryDoc[];
}

function workIdFromKey(key?: string): string | null {
  if (!key) return null;
  const m = key.match(/\/works\/(OL\d+W)/i);
  return m ? m[1] : null;
}

function coverUrl(coverId?: number): string | undefined {
  if (coverId == null) return undefined;
  return `https://covers.openlibrary.org/b/id/${coverId}-M.jpg`;
}

function mapDoc(doc: OpenLibraryDoc): SearchResult | null {
  const id = workIdFromKey(doc.key);
  if (!id || !doc.title?.trim()) return null;
  const authors = (doc.author_name ?? []).filter(Boolean);
  const subtitle = [authors.slice(0, 3).join(", "), doc.publisher?.[0]]
    .filter(Boolean)
    .join(" · ");
  const pages =
    doc.number_of_pages_median && doc.number_of_pages_median > 0
      ? Math.floor(doc.number_of_pages_median)
      : undefined;
  return {
    id,
    kind: "book",
    title: doc.title.trim(),
    year: doc.first_publish_year
      ? String(doc.first_publish_year)
      : undefined,
    image: coverUrl(doc.cover_i),
    subtitle: subtitle || "Book",
    url: `https://openlibrary.org/works/${id}`,
    progressTotal: pages,
    progressUnit: "pages",
  };
}

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

/** Open Library search — title, author, or combined (default). No API key. */
export async function searchOpenLibrary(
  query: string,
  field: BookSearchField = "any",
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  const q = query.trim();
  if (!q) return [];

  // Prefer dedicated title=/author= params (more precise than q=title:…).
  const params = new URLSearchParams({
    limit: "12",
    fields:
      "key,title,author_name,first_publish_year,cover_i,edition_count,number_of_pages_median,publisher,language",
  });
  if (field === "title") params.set("title", q);
  else if (field === "author") params.set("author", q);
  else params.set("q", q);

  // Browsers forbid setting User-Agent; sending it can break the request in Firefox.
  const headers: HeadersInit = { Accept: "application/json" };
  if (!isBrowser()) {
    (headers as Record<string, string>)["User-Agent"] = UA;
  }

  const res = await fetch(
    `https://openlibrary.org/search.json?${params.toString()}`,
    {
      headers,
      signal,
      mode: "cors",
      credentials: "omit",
    },
  );
  if (!res.ok) throw new Error(`Open Library ${res.status}`);
  const data = (await res.json()) as OpenLibrarySearchResponse;
  const out: SearchResult[] = [];
  for (const doc of data.docs ?? []) {
    const mapped = mapDoc(doc);
    if (mapped) out.push(mapped);
  }
  return out;
}
