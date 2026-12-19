import { describe, expect, it } from 'vitest';
import { IANAZone } from 'luxon';
import { CITIES, searchCities } from '../src/lib/cities';

describe('bundled city list', () => {
  it('has at least 400 cities, each with a valid time zone', () => {
    expect(CITIES.length).toBeGreaterThanOrEqual(400);
    for (const c of CITIES) expect(IANAZone.isValidZone(c.tz)).toBe(true);
  });

  it('finds the sample cities and ignores accents and case', () => {
    expect(searchCities('san fran')[0].tz).toBe('America/Los_Angeles');
    expect(searchCities('LONDON')[0].tz).toBe('Europe/London');
    expect(searchCities('karachi')[0].tz).toBe('Asia/Karachi');
    expect(searchCities('sydney')[0].tz).toBe('Australia/Sydney');
    expect(searchCities('são paulo')[0].tz).toBe('America/Sao_Paulo');
    expect(searchCities('pakistan').length).toBeGreaterThan(0);
    expect(searchCities('')).toEqual([]);
    expect(searchCities('zzzzqqq')).toEqual([]);
  });
});
