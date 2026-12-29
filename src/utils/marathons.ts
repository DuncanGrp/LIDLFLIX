import type { MarathonFilm, MovieMarathon } from '../types/admin';
import { getMovieBrief, getTmdbBackdropUrl, getTmdbPosterUrl } from '../services/tmdb';

type DefaultFilmTuple = readonly [tmdbId: number, title: string, year: string];

interface DefaultMarathonDefinition {
  id: string;
  name: string;
  description: string;
  sortOrder: number;
  films: ReadonlyArray<DefaultFilmTuple>;
}

/**
 * Built-in film universes. Only TMDB ids, titles and years are stored here so the
 * Movie Marathon page works instantly; posters, backdrops, overviews and runtimes
 * are resolved lazily from TMDB and cached in localStorage.
 */
const DEFAULT_MARATHON_DEFINITIONS: ReadonlyArray<DefaultMarathonDefinition> = [
  {
    id: 'mcu-chronological',
    name: 'Marvel Cinematic Universe — Chronological',
    description:
      'Every MCU film in story order, from Captain America: The First Avenger through to the new Avengers era. Press play and each film rolls into the next automatically.',
    sortOrder: 10,
    films: [
      [1771, 'Captain America: The First Avenger', '2011'],
      [299537, 'Captain Marvel', '2019'],
      [1726, 'Iron Man', '2008'],
      [10138, 'Iron Man 2', '2010'],
      [1724, 'The Incredible Hulk', '2008'],
      [10195, 'Thor', '2011'],
      [24428, 'The Avengers', '2012'],
      [68721, 'Iron Man 3', '2013'],
      [76338, 'Thor: The Dark World', '2013'],
      [100402, 'Captain America: The Winter Soldier', '2014'],
      [118340, 'Guardians of the Galaxy', '2014'],
      [283995, 'Guardians of the Galaxy Vol. 2', '2017'],
      [99861, 'Avengers: Age of Ultron', '2015'],
      [102899, 'Ant-Man', '2015'],
      [271110, 'Captain America: Civil War', '2016'],
      [497698, 'Black Widow', '2021'],
      [284054, 'Black Panther', '2018'],
      [315635, 'Spider-Man: Homecoming', '2017'],
      [284052, 'Doctor Strange', '2016'],
      [284053, 'Thor: Ragnarok', '2017'],
      [363088, 'Ant-Man and the Wasp', '2018'],
      [299536, 'Avengers: Infinity War', '2018'],
      [299534, 'Avengers: Endgame', '2019'],
      [429617, 'Spider-Man: Far From Home', '2019'],
      [566525, 'Shang-Chi and the Legend of the Ten Rings', '2021'],
      [524434, 'Eternals', '2021'],
      [634649, 'Spider-Man: No Way Home', '2021'],
      [453395, 'Doctor Strange in the Multiverse of Madness', '2022'],
      [616037, 'Thor: Love and Thunder', '2022'],
      [505642, 'Black Panther: Wakanda Forever', '2022'],
      [640146, 'Ant-Man and the Wasp: Quantumania', '2023'],
      [447365, 'Guardians of the Galaxy Vol. 3', '2023'],
      [609681, 'The Marvels', '2023'],
      [533535, 'Deadpool & Wolverine', '2024'],
      [822119, 'Captain America: Brave New World', '2025'],
      [986056, 'Thunderbolts*', '2025'],
      [617126, 'The Fantastic 4: First Steps', '2025'],
    ],
  },
  {
    id: 'iron-man-trilogy',
    name: 'Iron Man 1 to Iron Man 3',
    description:
      "Tony Stark's complete solo run — Iron Man, Iron Man 2 and Iron Man 3 back-to-back.",
    sortOrder: 20,
    films: [
      [1726, 'Iron Man', '2008'],
      [10138, 'Iron Man 2', '2010'],
      [68721, 'Iron Man 3', '2013'],
    ],
  },
  {
    id: 'spider-man-universe',
    name: 'Spider-Man: Every Film',
    description:
      'All eight big-screen Spider-Man films in order, from Tobey Maguire to Tom Holland.',
    sortOrder: 30,
    films: [
      [557, 'Spider-Man', '2002'],
      [558, 'Spider-Man 2', '2004'],
      [559, 'Spider-Man 3', '2007'],
      [1930, 'The Amazing Spider-Man', '2012'],
      [102382, 'The Amazing Spider-Man 2', '2014'],
      [315635, 'Spider-Man: Homecoming', '2017'],
      [429617, 'Spider-Man: Far From Home', '2019'],
      [634649, 'Spider-Man: No Way Home', '2021'],
    ],
  },
  {
    id: 'harry-potter',
    name: 'Harry Potter: Complete Collection',
    description:
      "All eight Harry Potter films in order, from The Philosopher's Stone to The Deathly Hallows Part 2.",
    sortOrder: 40,
    films: [
      [671, "Harry Potter and the Philosopher's Stone", '2001'],
      [672, 'Harry Potter and the Chamber of Secrets', '2002'],
      [673, 'Harry Potter and the Prisoner of Azkaban', '2004'],
      [674, 'Harry Potter and the Goblet of Fire', '2005'],
      [675, 'Harry Potter and the Order of the Phoenix', '2007'],
      [767, 'Harry Potter and the Half-Blood Prince', '2009'],
      [12444, 'Harry Potter and the Deathly Hallows: Part 1', '2010'],
      [12445, 'Harry Potter and the Deathly Hallows: Part 2', '2011'],
    ],
  },
  {
    id: 'star-wars-skywalker',
    name: 'Star Wars: Skywalker Saga',
    description:
      'The full Skywalker Saga in story order — Episode I through Episode IX, plus Solo and Rogue One.',
    sortOrder: 50,
    films: [
      [1893, 'Star Wars: Episode I – The Phantom Menace', '1999'],
      [1894, 'Star Wars: Episode II – Attack of the Clones', '2002'],
      [1895, 'Star Wars: Episode III – Revenge of the Sith', '2005'],
      [348350, 'Solo: A Star Wars Story', '2018'],
      [330459, 'Rogue One: A Star Wars Story', '2016'],
      [11, 'Star Wars: Episode IV – A New Hope', '1977'],
      [1891, 'Star Wars: Episode V – The Empire Strikes Back', '1980'],
      [1892, 'Star Wars: Episode VI – Return of the Jedi', '1983'],
      [140607, 'Star Wars: Episode VII – The Force Awakens', '2015'],
      [181808, 'Star Wars: Episode VIII – The Last Jedi', '2017'],
      [181812, 'Star Wars: Episode IX – The Rise of Skywalker', '2019'],
    ],
  },
  {
    id: 'middle-earth',
    name: 'Middle-earth: The Hobbit & The Lord of the Rings',
    description:
      'All six Peter Jackson journeys through Middle-earth in story order — The Hobbit trilogy then The Lord of the Rings trilogy.',
    sortOrder: 60,
    films: [
      [49051, 'The Hobbit: An Unexpected Journey', '2012'],
      [57158, 'The Hobbit: The Desolation of Smaug', '2013'],
      [122917, 'The Hobbit: The Battle of the Five Armies', '2014'],
      [120, 'The Lord of the Rings: The Fellowship of the Ring', '2001'],
      [121, 'The Lord of the Rings: The Two Towers', '2002'],
      [122, 'The Lord of the Rings: The Return of the King', '2003'],
    ],
  },
  {
    id: 'fast-furious',
    name: 'Fast & Furious: Complete Saga',
    description: 'Every mainline Fast film from The Fast and the Furious through to Fast X.',
    sortOrder: 70,
    films: [
      [9799, 'The Fast and the Furious', '2001'],
      [584, '2 Fast 2 Furious', '2003'],
      [9615, 'The Fast and the Furious: Tokyo Drift', '2006'],
      [13804, 'Fast & Furious', '2009'],
      [51497, 'Fast Five', '2011'],
      [82992, 'Fast & Furious 6', '2013'],
      [168259, 'Furious 7', '2015'],
      [337339, 'The Fate of the Furious', '2017'],
      [385128, 'F9', '2021'],
      [385687, 'Fast X', '2023'],
    ],
  },
  {
    id: 'jurassic',
    name: 'Jurassic Park & Jurassic World',
    description: 'All six Jurassic films in release order, from the 1993 original to Dominion.',
    sortOrder: 80,
    films: [
      [329, 'Jurassic Park', '1993'],
      [330, 'The Lost World: Jurassic Park', '1997'],
      [331, 'Jurassic Park III', '2001'],
      [135397, 'Jurassic World', '2015'],
      [351286, 'Jurassic World: Fallen Kingdom', '2018'],
      [568124, 'Jurassic World Dominion', '2022'],
    ],
  },
  {
    id: 'john-wick',
    name: 'John Wick: Chapters 1–4',
    description: 'All four John Wick chapters in order, back-to-back.',
    sortOrder: 90,
    films: [
      [245891, 'John Wick', '2014'],
      [324552, 'John Wick: Chapter 2', '2017'],
      [458156, 'John Wick: Chapter 3 – Parabellum', '2019'],
      [603692, 'John Wick: Chapter 4', '2023'],
    ],
  },
  {
    id: 'dark-knight',
    name: 'The Dark Knight Trilogy',
    description: "Christopher Nolan's Batman trilogy — Batman Begins, The Dark Knight and The Dark Knight Rises.",
    sortOrder: 100,
    films: [
      [272, 'Batman Begins', '2005'],
      [155, 'The Dark Knight', '2008'],
      [49026, 'The Dark Knight Rises', '2012'],
    ],
  },
  {
    id: 'back-to-the-future',
    name: 'Back to the Future Trilogy',
    description: 'Marty McFly and Doc Brown across all three time-travelling adventures.',
    sortOrder: 110,
    films: [
      [105, 'Back to the Future', '1985'],
      [165, 'Back to the Future Part II', '1989'],
      [196, 'Back to the Future Part III', '1990'],
    ],
  },
  {
    id: 'matrix',
    name: 'The Matrix: Complete Saga',
    description: 'All four Matrix films in release order, from 1999 to Resurrections.',
    sortOrder: 120,
    films: [
      [603, 'The Matrix', '1999'],
      [604, 'The Matrix Reloaded', '2003'],
      [605, 'The Matrix Revolutions', '2003'],
      [624860, 'The Matrix Resurrections', '2021'],
    ],
  },
];

export const MAX_MARATHON_FILMS = 100;

export function buildMarathonFilm(
  tmdbId: number,
  title: string,
  year: string
): MarathonFilm {
  return {
    tmdbId,
    title,
    year,
    overview: '',
    posterUrl: '',
    backdropUrl: '',
    runtimeMinutes: 0,
    releaseDate: year ? `${year}-01-01` : '',
  };
}

export const DEFAULT_MOVIE_MARATHONS: ReadonlyArray<MovieMarathon> =
  DEFAULT_MARATHON_DEFINITIONS.map((def) => ({
    id: def.id,
    name: def.name,
    description: def.description,
    films: def.films.map(([tmdbId, title, year]) => buildMarathonFilm(tmdbId, title, year)),
    enabled: true,
    sortOrder: def.sortOrder,
    updatedAtMs: 0,
    isDefault: true,
  }));

export function sortMarathons(marathons: MovieMarathon[]): MovieMarathon[] {
  return [...marathons].sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    const aDefault = a.isDefault ? 1 : 0;
    const bDefault = b.isDefault ? 1 : 0;
    if (aDefault !== bDefault) return bDefault - aDefault;
    return a.name.localeCompare(b.name);
  });
}

/** Built-in film universes merged with admin-created marathons from Firestore. */
export function mergeMarathons(customMarathons: MovieMarathon[]): MovieMarathon[] {
  const byId = new Map<string, MovieMarathon>();
  for (const def of DEFAULT_MOVIE_MARATHONS) {
    byId.set(def.id, def);
  }
  for (const marathon of customMarathons) {
    byId.set(marathon.id, marathon);
  }
  return sortMarathons(Array.from(byId.values()));
}

// ==========================================
// Lazy film metadata resolution (posters, backdrops, runtimes, overviews)
// ==========================================

const FILM_META_CACHE_KEY = 'lidlflix_marathon_film_meta_v1';
const FILM_META_TTL_MS = 14 * 24 * 60 * 60 * 1000;

export interface MarathonFilmMeta {
  tmdbId: number;
  title: string;
  year: string;
  overview: string;
  posterUrl: string;
  backdropUrl: string;
  runtimeMinutes: number;
  releaseDate: string;
  cachedAtMs: number;
}

export type MarathonFilmMetaMap = Record<number, MarathonFilmMeta>;

export function readMarathonFilmMetaCache(): MarathonFilmMetaMap {
  try {
    const raw = window.localStorage.getItem(FILM_META_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, MarathonFilmMeta>;
    const now = Date.now();
    const fresh: MarathonFilmMetaMap = {};
    for (const key of Object.keys(parsed)) {
      const entry = parsed[key];
      if (!entry || typeof entry !== 'object') continue;
      if (!entry.cachedAtMs || now - entry.cachedAtMs > FILM_META_TTL_MS) continue;
      const id = Number(key);
      if (!Number.isFinite(id) || id < 1) continue;
      fresh[id] = entry;
    }
    return fresh;
  } catch {
    return {};
  }
}

export function writeMarathonFilmMetaCache(map: MarathonFilmMetaMap): void {
  try {
    window.localStorage.setItem(FILM_META_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors — metadata will simply re-fetch next time
  }
}

/** Merges cached TMDB metadata into marathon films that are missing artwork/details. */
export function applyMarathonFilmMeta(
  films: MarathonFilm[],
  metaMap: MarathonFilmMetaMap
): MarathonFilm[] {
  return films.map((film) => {
    const meta = metaMap[film.tmdbId];
    if (!meta) return film;
    return {
      ...film,
      title: meta.title || film.title,
      year: meta.year || film.year,
      overview: meta.overview || film.overview,
      posterUrl: meta.posterUrl || film.posterUrl,
      backdropUrl: meta.backdropUrl || film.backdropUrl,
      runtimeMinutes: meta.runtimeMinutes || film.runtimeMinutes,
      releaseDate: meta.releaseDate || film.releaseDate,
    };
  });
}

export function getMissingMarathonMetaIds(
  films: MarathonFilm[],
  metaMap: MarathonFilmMetaMap
): number[] {
  const ids: number[] = [];
  const seen = new Set<number>();
  for (const film of films) {
    if (seen.has(film.tmdbId)) continue;
    seen.add(film.tmdbId);
    // Custom marathons persist complete metadata, so they never need a TMDB lookup
    if (film.posterUrl && film.runtimeMinutes > 0) continue;
    const meta = metaMap[film.tmdbId];
    if (!meta || !meta.posterUrl) ids.push(film.tmdbId);
  }
  return ids;
}

/** Fetches lightweight TMDB details for the given movie ids (limited concurrency). */
export async function fetchMarathonFilmMeta(
  tmdbIds: number[]
): Promise<MarathonFilmMetaMap> {
  const out: MarathonFilmMetaMap = {};
  const batchSize = 6;
  for (let i = 0; i < tmdbIds.length; i += batchSize) {
    const slice = tmdbIds.slice(i, i + batchSize);
    const results = await Promise.all(
      slice.map(async (id) => {
        try {
          const movie = await getMovieBrief(id);
          const releaseDate = movie.release_date || '';
          const meta: MarathonFilmMeta = {
            tmdbId: id,
            title: movie.title || movie.original_title || '',
            year: releaseDate.length >= 4 ? releaseDate.slice(0, 4) : '',
            overview: (movie.overview || '').slice(0, 800),
            posterUrl: getTmdbPosterUrl(movie.poster_path, 'w342'),
            backdropUrl: getTmdbBackdropUrl(movie.backdrop_path, 'w1280'),
            runtimeMinutes: movie.runtime && movie.runtime > 0 ? Math.round(movie.runtime) : 0,
            releaseDate,
            cachedAtMs: Date.now(),
          };
          return meta;
        } catch {
          return null;
        }
      })
    );
    for (const meta of results) {
      if (meta) out[meta.tmdbId] = meta;
    }
    // If the very first batch fails completely, the catalog proxy is unavailable — stop early
    if (i === 0 && results.every((meta) => meta === null)) break;
  }
  return out;
}

export function getMarathonTotalRuntimeMinutes(films: MarathonFilm[]): number {
  return films.reduce((sum, film) => sum + Math.max(0, film.runtimeMinutes || 0), 0);
}
