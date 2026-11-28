import type { SearchResult } from "./types";

export const MOCK_ANIME: SearchResult[] = [
  {
    id: "52991",
    kind: "anime",
    title: "Frieren: Beyond Journey's End",
    year: "2023",
    score: 9.3,
    subtitle: "TV",
    url: "https://myanimelist.net/anime/52991",
  },
  {
    id: "5114",
    kind: "anime",
    title: "Fullmetal Alchemist: Brotherhood",
    year: "2009",
    score: 9.1,
    subtitle: "TV",
    url: "https://myanimelist.net/anime/5114",
  },
  {
    id: "9253",
    kind: "anime",
    title: "Steins;Gate",
    year: "2011",
    score: 9.0,
    subtitle: "TV",
    url: "https://myanimelist.net/anime/9253",
  },
  {
    id: "28977",
    kind: "anime",
    title: "Gintama°",
    year: "2015",
    score: 9.0,
    subtitle: "TV",
    url: "https://myanimelist.net/anime/28977",
  },
  {
    id: "38524",
    kind: "anime",
    title: "Attack on Titan Final Season",
    year: "2020",
    score: 8.9,
    subtitle: "TV",
    url: "https://myanimelist.net/anime/38524",
  },
  {
    id: "11061",
    kind: "anime",
    title: "Hunter x Hunter (2011)",
    year: "2011",
    score: 9.0,
    subtitle: "TV",
    url: "https://myanimelist.net/anime/11061",
  },
  {
    id: "21",
    kind: "anime",
    title: "One Piece",
    year: "1999",
    score: 8.7,
    subtitle: "TV",
    url: "https://myanimelist.net/anime/21",
  },
  {
    id: "16498",
    kind: "anime",
    title: "Attack on Titan",
    year: "2013",
    score: 8.5,
    subtitle: "TV",
    url: "https://myanimelist.net/anime/16498",
  },
];

export function searchMockAnime(query: string): SearchResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return MOCK_ANIME.filter((a) => a.title.toLowerCase().includes(q));
}
