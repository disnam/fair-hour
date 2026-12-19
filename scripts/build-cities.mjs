// Builds src/data/cities.json from the city-timezones dataset (dev dependency only).
// Keeps the 500 largest cities plus the largest city of every other time zone,
// so the search covers every zone and works offline. Run with: npm run cities
import { writeFileSync } from 'node:fs';
import ct from 'city-timezones';

const rename = { 'United States of America': 'United States', 'Republic of Serbia': 'Serbia', 'The Bahamas': 'Bahamas' };
const validZone = (tz) => {
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch { return false; }
};

const rows = ct.cityMapping
  .filter((c) => c.timezone && validZone(c.timezone) && c.pop > 0)
  .map((c) => ({ city: c.city, country: rename[c.country] ?? c.country, region: c.province ?? '', tz: c.timezone, pop: c.pop }))
  .sort((a, b) => b.pop - a.pop);

const seen = new Set();
const pick = [];
const add = (c) => {
  const key = `${c.city}|${c.country}`;
  if (seen.has(key)) return;
  seen.add(key);
  pick.push(c);
};
rows.slice(0, 700).forEach((c) => pick.length < 500 && add(c));
const zones = new Set(pick.map((c) => c.tz));
for (const c of rows) if (!zones.has(c.tz)) { zones.add(c.tz); add(c); }

pick.sort((a, b) => b.pop - a.pop);
const out = pick.map((c) => [c.city, c.country, c.tz]);
writeFileSync(new URL('../src/data/cities.json', import.meta.url), JSON.stringify(out) + '\n');
console.log(`Wrote ${out.length} cities across ${zones.size} time zones.`);
