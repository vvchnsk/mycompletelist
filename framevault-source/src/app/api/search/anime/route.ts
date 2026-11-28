import { NextResponse } from "next/server";
import { searchAniList } from "@/lib/anilist";
import { searchJikan } from "@/lib/jikan";
import { searchMockAnime } from "@/lib/mock-anime";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();

  if (!q) {
    return NextResponse.json({
      results: [],
      source: "none",
      message:
        "Enter a title to search anime (MyAnimeList via Jikan, AniList fallback).",
    });
  }

  try {
    const results = await searchJikan(q, "anime");
    if (results.length) {
      return NextResponse.json({ results, source: "jikan" });
    }
  } catch {
    // try AniList next
  }

  try {
    const results = await searchAniList(q, "anime");
    if (results.length) {
      return NextResponse.json({
        results,
        source: "anilist",
        message:
          "MyAnimeList (Jikan) was unreachable — results from AniList with MAL links when available.",
      });
    }
  } catch {
    // fall through to demo
  }

  const demo = searchMockAnime(q);
  return NextResponse.json({
    results: demo,
    source: "demo",
    message: demo.length
      ? "Live anime APIs unavailable — showing demo catalog matches."
      : "No anime matches in the demo catalog either.",
  });
}
