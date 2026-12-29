import { NextResponse } from "next/server";
import { searchMockSeries } from "@/lib/mock-series";
import { normalizeOmdbApiKey } from "@/lib/omdb-client";
import type { SearchResult } from "@/lib/types";

interface OmdbSearchHit {
  Title: string;
  Year: string;
  imdbID: string;
  Type: string;
  Poster: string;
}

interface OmdbDetail {
  imdbRating?: string;
  Genre?: string;
  totalSeasons?: string;
}

async function searchOmdbSeries(
  query: string,
  apiKey: string,
): Promise<SearchResult[]> {
  const searchUrl = `https://www.omdbapi.com/?apikey=${apiKey}&type=series&s=${encodeURIComponent(query)}`;
  const res = await fetch(searchUrl, { next: { revalidate: 3600 } });
  if (!res.ok) throw new Error(`OMDb search failed (${res.status})`);
  const data = (await res.json()) as {
    Response?: string;
    Search?: OmdbSearchHit[];
  };

  if (data.Response === "False" || !data.Search?.length) {
    return [];
  }

  const top = data.Search.slice(0, 10);
  return Promise.all(
    top.map(async (hit) => {
      let score: number | undefined;
      let subtitle = hit.Type;
      try {
        const detailRes = await fetch(
          `https://www.omdbapi.com/?apikey=${apiKey}&i=${hit.imdbID}`,
          { next: { revalidate: 86400 } },
        );
        if (detailRes.ok) {
          const detail = (await detailRes.json()) as OmdbDetail;
          const rating = Number.parseFloat(detail.imdbRating ?? "");
          if (!Number.isNaN(rating)) score = rating;
          if (detail.Genre) {
            subtitle = detail.totalSeasons
              ? `${detail.Genre} · ${detail.totalSeasons} seasons`
              : detail.Genre;
          }
        }
      } catch {
        // keep basic fields
      }

      return {
        id: hit.imdbID,
        kind: "series" as const,
        title: hit.Title,
        year: hit.Year,
        image: hit.Poster && hit.Poster !== "N/A" ? hit.Poster : undefined,
        score,
        subtitle,
        url: `https://www.imdb.com/title/${hit.imdbID}/`,
        progressUnit: "episodes" as const,
      };
    }),
  );
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();

  if (!q) {
    return NextResponse.json({
      results: searchMockSeries(""),
      source: "demo",
      message: "Showing demo TV series. Type to search.",
    });
  }

  const apiKey = normalizeOmdbApiKey(process.env.OMDB_API_KEY);
  if (!apiKey) {
    return NextResponse.json({
      results: searchMockSeries(q),
      source: "demo",
      message:
        "Using built-in demo catalog. Add OMDB_API_KEY for live IMDb TV search via OMDb.",
    });
  }

  try {
    const results = await searchOmdbSeries(q, apiKey);
    if (!results.length) {
      return NextResponse.json({
        results: searchMockSeries(q),
        source: "demo",
        message: "No OMDb matches — showing demo catalog hits instead.",
      });
    }
    return NextResponse.json({ results, source: "omdb" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "OMDb request failed";
    return NextResponse.json({
      results: searchMockSeries(q),
      source: "demo",
      message: `${message}. Fell back to demo catalog.`,
    });
  }
}
