import type { SearchResult } from "./types";

export const MOCK_MANGA: SearchResult[] = [
  {
    id: "2",
    kind: "manga",
    title: "Berserk",
    year: "1989",
    score: 9.4,
    subtitle: "Manga",
    url: "https://myanimelist.net/manga/2",
  },
  {
    id: "13",
    kind: "manga",
    title: "One Piece",
    year: "1997",
    score: 9.2,
    subtitle: "Manga",
    url: "https://myanimelist.net/manga/13",
  },
  {
    id: "1706",
    kind: "manga",
    title: "Vinland Saga",
    year: "2005",
    score: 8.9,
    subtitle: "Manga",
    url: "https://myanimelist.net/manga/1706",
  },
  {
    id: "656",
    kind: "manga",
    title: "Vagabond",
    year: "1998",
    score: 9.2,
    subtitle: "Manga",
    url: "https://myanimelist.net/manga/656",
  },
  {
    id: "51",
    kind: "manga",
    title: "Death Note",
    year: "2003",
    score: 8.6,
    subtitle: "Manga",
    url: "https://myanimelist.net/manga/51",
  },
  {
    id: "1",
    kind: "manga",
    title: "Monster",
    year: "1994",
    score: 9.1,
    subtitle: "Manga",
    url: "https://myanimelist.net/manga/1",
  },
  {
    id: "116778",
    kind: "manga",
    title: "Chainsaw Man",
    year: "2018",
    score: 8.7,
    subtitle: "Manga",
    url: "https://myanimelist.net/manga/116778",
  },
  {
    id: "23390",
    kind: "manga",
    title: "Shingeki no Kyojin",
    year: "2009",
    score: 8.5,
    subtitle: "Manga",
    url: "https://myanimelist.net/manga/23390",
  },
];

export function searchMockManga(query: string): SearchResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return MOCK_MANGA.filter((m) => m.title.toLowerCase().includes(q));
}
