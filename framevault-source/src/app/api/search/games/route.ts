import { NextResponse } from "next/server";
import { searchRawgGames } from "@/lib/rawg-client";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim();
  if (!q) {
    return NextResponse.json({
      results: [],
      source: "rawg",
      message: "Enter a game title to search.",
    });
  }

  const key = (
    process.env.RAWG_API_KEY ||
    process.env.NEXT_PUBLIC_RAWG_API_KEY ||
    ""
  ).trim();
  if (!key) {
    return NextResponse.json({
      results: [],
      source: "rawg",
      message:
        "Add Actions secret RAWG_API_KEY (free at rawg.io/apidocs) and re-run the Pages workflow for live game search.",
    });
  }

  try {
    const results = await searchRawgGames(q);
    return NextResponse.json({
      results,
      source: "rawg",
      message: results.length
        ? "RAWG · games (data by RAWG)"
        : "No RAWG matches — try another title or Add manually.",
    });
  } catch (error) {
    return NextResponse.json(
      {
        results: [],
        source: "error",
        message:
          error instanceof Error ? error.message : "RAWG search failed",
      },
      { status: 502 },
    );
  }
}
