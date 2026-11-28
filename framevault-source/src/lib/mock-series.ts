import type { SearchResult } from "./types";

/** Offline / no-key TV series catalog (IMDb-style ids). */
export const MOCK_SERIES: SearchResult[] = [
  {
    id: "tt0944947",
    kind: "series",
    title: "Game of Thrones",
    year: "2011",
    score: 9.2,
    subtitle: "Action, Adventure, Drama",
    progressTotal: 73,
    progressUnit: "episodes",
    image:
      "https://m.media-amazon.com/images/M/MV5BNGYxOGJkMjItZjVkZC00OGEzLWExNjktOTZmNGZhZmRlMTk2XkEyXkFqcGc@._V1_SX300.jpg",
    url: "https://www.imdb.com/title/tt0944947/",
  },
  {
    id: "tt0903747",
    kind: "series",
    title: "Breaking Bad",
    year: "2008",
    score: 9.5,
    subtitle: "Crime, Drama, Thriller",
    progressTotal: 62,
    progressUnit: "episodes",
    image:
      "https://m.media-amazon.com/images/M/MV5BMzU5ZGYzNmQtMTdhYy00OGRiLTg0NmQtYjVjNzliZTg1ZGE4XkEyXkFqcGc@._V1_SX300.jpg",
    url: "https://www.imdb.com/title/tt0903747/",
  },
  {
    id: "tt4574334",
    kind: "series",
    title: "Stranger Things",
    year: "2016",
    score: 8.6,
    subtitle: "Drama, Fantasy, Horror",
    progressTotal: 42,
    progressUnit: "episodes",
    image:
      "https://m.media-amazon.com/images/M/MV5BMjEzMDAxOTUyMV5BMl5BanBnXkFtZTgwNzAxMzYzOTE@._V1_SX300.jpg",
    url: "https://www.imdb.com/title/tt4574334/",
  },
  {
    id: "tt0386676",
    kind: "series",
    title: "The Office",
    year: "2005",
    score: 9.0,
    subtitle: "Comedy",
    progressTotal: 201,
    progressUnit: "episodes",
    image:
      "https://m.media-amazon.com/images/M/MV5BZjQwYzBlYzUtZjhhOS00ZDQ0LWE0NzAtYTk4MjgzZTNkZWEzXkEyXkFqcGc@._V1_SX300.jpg",
    url: "https://www.imdb.com/title/tt0386676/",
  },
  {
    id: "tt1475582",
    kind: "series",
    title: "Sherlock",
    year: "2010",
    score: 9.1,
    subtitle: "Crime, Drama, Mystery",
    progressTotal: 13,
    progressUnit: "episodes",
    image:
      "https://m.media-amazon.com/images/M/MV5BMjRhZDdjMDYtMTg5Yy00NGI4LWI3ZDgtYjNkNDc4MzJkNDRjXkEyXkFqcGc@._V1_SX300.jpg",
    url: "https://www.imdb.com/title/tt1475582/",
  },
  {
    id: "tt2442560",
    kind: "series",
    title: "Peaky Blinders",
    year: "2013",
    score: 8.7,
    subtitle: "Crime, Drama",
    progressTotal: 36,
    progressUnit: "episodes",
    image:
      "https://m.media-amazon.com/images/M/MV5BOGM0NGY3ZmItOGE2ZC00OWIxLTk0N2EtZWY4Yzg3ZDlhNGI3XkEyXkFqcGc@._V1_SX300.jpg",
    url: "https://www.imdb.com/title/tt2442560/",
  },
  {
    id: "tt8111088",
    kind: "series",
    title: "The Mandalorian",
    year: "2019",
    score: 8.6,
    subtitle: "Action, Adventure, Fantasy",
    progressTotal: 24,
    progressUnit: "episodes",
    image:
      "https://m.media-amazon.com/images/M/MV5BNjgxZGM0OWUtZGY1MS00MWRmLTk2N2ItYjQyZTI1OThlZDliXkEyXkFqcGc@._V1_SX300.jpg",
    url: "https://www.imdb.com/title/tt8111088/",
  },
  {
    id: "tt5753856",
    kind: "series",
    title: "Dark",
    year: "2017",
    score: 8.7,
    subtitle: "Crime, Drama, Mystery",
    progressTotal: 26,
    progressUnit: "episodes",
    image:
      "https://m.media-amazon.com/images/M/MV5BMTUzNjQ2MTY5NV5BMl5BanBnXkFtZTgwOTAzNTQxNDM@._V1_SX300.jpg",
    url: "https://www.imdb.com/title/tt5753856/",
  },
];

export function searchMockSeries(query: string): SearchResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return MOCK_SERIES.slice(0, 8);
  return MOCK_SERIES.filter(
    (s) =>
      s.title.toLowerCase().includes(q) ||
      s.year?.includes(q) ||
      s.subtitle?.toLowerCase().includes(q),
  );
}
