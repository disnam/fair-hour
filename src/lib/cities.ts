import raw from '../data/cities.json';

export type City = { city: string; country: string; tz: string; key: string };

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export const CITIES: City[] = (raw as [string, string, string][]).map(([city, country, tz]) => ({
  city, country, tz, key: fold(`${city} ${country}`),
}));

/** Offline search: cities whose name starts with the query rank first, then any word match, by size. */
export function searchCities(query: string, limit = 8): City[] {
  const q = fold(query.trim());
  if (!q) return [];
  const starts: City[] = [];
  const words: City[] = [];
  const tzHits: City[] = [];
  for (const c of CITIES) {
    const name = fold(c.city);
    if (name.startsWith(q)) starts.push(c);
    else if (c.key.split(/[\s,()-]+/).some((w) => w.startsWith(q)) || c.key.includes(q)) words.push(c);
    else if (q.length >= 3 && fold(c.tz).includes(q.replace(/\s+/g, '_'))) tzHits.push(c);
    if (starts.length >= limit) break;
  }
  // Time-zone names (e.g. "kolkata" for Calcutta-era names) only help when nothing else matched.
  return (starts.length || words.length ? [...starts, ...words] : tzHits).slice(0, limit);
}
