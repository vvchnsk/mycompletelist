import type { SearchResult } from "./types";

/** Offline / no-key fallback catalog with IMDb-style ids. */
export const MOCK_FILMS: SearchResult[] = [
  {
    id: "tt0111161",
    kind: "film",
    title: "The Shawshank Redemption",
    year: "1994",
    score: 9.3,
    subtitle: "Drama",
    image:
      "https://m.media-amazon.com/images/M/MV5BMDAyY2FhYjctNDc5OS00MDNlLThiMGUtY2UxYWVkNGY2ZjljXkEyXkFqcGc@._V1_SX300.jpg",
    url: "https://www.imdb.com/title/tt0111161/",
  },
  {
    id: "tt0068646",
    kind: "film",
    title: "The Godfather",
    year: "1972",
    score: 9.2,
    subtitle: "Crime, Drama",
    image:
      "https://m.media-amazon.com/images/M/MV5BNGEwYjgwOGQtYjg5ZS00Njc1LTk2ZGEtM2QwZWQ2NjdhZTE5XkEyXkFqcGc@._V1_SX300.jpg",
    url: "https://www.imdb.com/title/tt0068646/",
  },
  {
    id: "tt0468569",
    kind: "film",
    title: "The Dark Knight",
    year: "2008",
    score: 9.0,
    subtitle: "Action, Crime, Drama",
    image:
      "https://m.media-amazon.com/images/M/MV5BMTMxNTMwODM0NF5BMl5BanBnXkFtZTcwODAyMTk2Mw@@._V1_SX300.jpg",
    url: "https://www.imdb.com/title/tt0468569/",
  },
  {
    id: "tt0109830",
    kind: "film",
    title: "Forrest Gump",
    year: "1994",
    score: 8.8,
    subtitle: "Drama, Romance",
    image:
      "https://m.media-amazon.com/images/M/MV5BNDYwNzVjMTItZmU5YS00YjQ5LTljYjgtMjY2NDVmYWMyNWFmXkEyXkFqcGc@._V1_SX300.jpg",
    url: "https://www.imdb.com/title/tt0109830/",
  },
  {
    id: "tt0137523",
    kind: "film",
    title: "Fight Club",
    year: "1999",
    score: 8.8,
    subtitle: "Drama",
    image:
      "https://m.media-amazon.com/images/M/MV5BOTgyOGQ1NDItNGU3Ny00MjU3LTg2YWEtNmEyYjBiMjI1Y2M5XkEyXkFqcGc@._V1_SX300.jpg",
    url: "https://www.imdb.com/title/tt0137523/",
  },
  {
    id: "tt0110912",
    kind: "film",
    title: "Pulp Fiction",
    year: "1994",
    score: 8.9,
    subtitle: "Crime, Drama",
    image:
      "https://m.media-amazon.com/images/M/MV5BYTViYTE3ZGQtNDBlMC00ZTAyLTkyODMtZGRiZDg0MjA2YThkXkEyXkFqcGc@._V1_SX300.jpg",
    url: "https://www.imdb.com/title/tt0110912/",
  },
  {
    id: "tt1375666",
    kind: "film",
    title: "Inception",
    year: "2010",
    score: 8.8,
    subtitle: "Action, Adventure, Sci-Fi",
    image:
      "https://m.media-amazon.com/images/M/MV5BMjAxMzY3NjcxNF5BMl5BanBnXkFtZTcwNTI5OTM0Mw@@._V1_SX300.jpg",
    url: "https://www.imdb.com/title/tt1375666/",
  },
  {
    id: "tt0816692",
    kind: "film",
    title: "Interstellar",
    year: "2014",
    score: 8.7,
    subtitle: "Adventure, Drama, Sci-Fi",
    image:
      "https://m.media-amazon.com/images/M/MV5BYzdjMDAxZGItMjI2My00ODA1LTlkNzItOWFjMDU5ZDJlYWY3XkEyXkFqcGc@._V1_SX300.jpg",
    url: "https://www.imdb.com/title/tt0816692/",
  },
  {
    id: "tt6751668",
    kind: "film",
    title: "Parasite",
    year: "2019",
    score: 8.5,
    subtitle: "Drama, Thriller",
    image:
      "https://m.media-amazon.com/images/M/MV5BYjk1Y2U4MjQtY2ZiNS00OWQyLWI3MmYtZWUwNmRjYWRiNWNhXkEyXkFqcGc@._V1_SX300.jpg",
    url: "https://www.imdb.com/title/tt6751668/",
  },
  {
    id: "tt15398776",
    kind: "film",
    title: "Oppenheimer",
    year: "2023",
    score: 8.3,
    subtitle: "Biography, Drama, History",
    image:
      "https://m.media-amazon.com/images/M/MV5BN2JkMDc5MGQtZjg3YS00NmFiLWIyZmQtZTJmNTM5MjVmYTQ4XkEyXkFqcGc@._V1_SX300.jpg",
    url: "https://www.imdb.com/title/tt15398776/",
  },
  {
    id: "tt0241527",
    kind: "film",
    title: "Harry Potter and the Sorcerer's Stone",
    year: "2001",
    score: 7.6,
    subtitle: "Adventure, Family, Fantasy",
    image:
      "https://m.media-amazon.com/images/M/MV5BNTU1MzgyMDMtMzBlZS00YzczLThmYWEtMjU3YmFlOWEyMjE1XkEyXkFqcGc@._V1_SX300.jpg",
    url: "https://www.imdb.com/title/tt0241527/",
  },
  {
    id: "tt0120737",
    kind: "film",
    title: "The Lord of the Rings: The Fellowship of the Ring",
    year: "2001",
    score: 8.9,
    subtitle: "Action, Adventure, Drama",
    image:
      "https://m.media-amazon.com/images/M/MV5BNzIxMDQ2YTctNDY4MC00ZTRhLTk4ODQtMTVlOWY4NTdiYmMwXkEyXkFqcGc@._V1_SX300.jpg",
    url: "https://www.imdb.com/title/tt0120737/",
  },
];

export function searchMockFilms(query: string): SearchResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return MOCK_FILMS.slice(0, 8);
  return MOCK_FILMS.filter(
    (f) =>
      f.title.toLowerCase().includes(q) ||
      f.year?.includes(q) ||
      f.subtitle?.toLowerCase().includes(q),
  );
}
