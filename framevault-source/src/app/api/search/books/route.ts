import { NextResponse } from "next/server";
import { searchGoogleBooks } from "@/lib/google-books-client";
import { searchOpenLibrary } from "@/lib/openlibrary";
import type { BookSearchField } from "@/lib/types";

function parseField(raw: string | null): BookSearchField {
  if (raw === "title" || raw === "author" || raw === "any") return raw;
  return "any";
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();
  const field = parseField(searchParams.get("field"));

  if (!q) {
    return NextResponse.json({
      results: [],
      source: "none",
      message: "Enter a book title or author to search.",
    });
  }

  const hasGoogle = Boolean(
    (process.env.GOOGLE_BOOKS_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_BOOKS_API_KEY || "").trim(),
  );

  if (hasGoogle) {
    try {
      const results = await searchGoogleBooks(q, field);
      if (results.length) {
        return NextResponse.json({
          results,
          source: "googlebooks",
          message:
            field === "author"
              ? "Google Books · by author"
              : field === "title"
                ? "Google Books · by title"
                : "Google Books · title & author",
        });
      }
    } catch {
      // fall through to Open Library
    }
  }

  try {
    const results = await searchOpenLibrary(q, field);
    return NextResponse.json({
      results,
      source: "openlibrary",
      message:
        field === "author"
          ? "Open Library · search by author"
          : field === "title"
            ? "Open Library · search by title"
            : "Open Library · title & author",
    });
  } catch (error) {
    return NextResponse.json(
      {
        results: [],
        source: "error",
        message:
          error instanceof Error
            ? error.message
            : "Book search failed",
      },
      { status: 502 },
    );
  }
}
