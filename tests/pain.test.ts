import { describe, expect, it } from 'vitest';
import { bandAt, breaksLimit, painFor, slotPains } from '../src/lib/pain';
import { makePerson } from '../src/lib/types';
import { DateTime } from 'luxon';

const hm = (h: number, m = 0) => h * 60 + m;
const london = makePerson({ name: 'Tom', city: 'London', country: 'United Kingdom', tz: 'Europe/London' });

describe('pain bands at their edges (working 09:00–18:00)', () => {
  it('scores single minutes on the right side of each edge', () => {
    expect(bandAt(hm(8, 59), london)).toBe(1);
    expect(bandAt(hm(9, 0), london)).toBe(0);
    expect(bandAt(hm(17, 59), london)).toBe(0);
    expect(bandAt(hm(18, 0), london)).toBe(1);
    expect(bandAt(hm(22, 59), london)).toBe(1);
    expect(bandAt(hm(23, 0), london)).toBe(3);
    expect(bandAt(hm(5, 59), london)).toBe(3);
    expect(bandAt(hm(6, 0), london)).toBe(1);
    expect(bandAt(hm(0, 0), london)).toBe(3);
  });

  it('a meeting that ends exactly when work ends is painless', () => {
    expect(painFor(hm(17), 60, london)).toBe(0);
    expect(painFor(hm(9), 60, london)).toBe(0);
  });

  it('a meeting that crosses a band takes the worst band', () => {
    expect(painFor(hm(8, 30), 60, london)).toBe(1);
    expect(painFor(hm(17, 30), 60, london)).toBe(1);
    expect(painFor(hm(22), 60, london)).toBe(1);
    expect(painFor(hm(22), 90, london)).toBe(3);
    expect(painFor(hm(22, 30), 45, london)).toBe(3);
    expect(painFor(hm(6), 60, london)).toBe(1);
    expect(painFor(hm(5, 30), 60, london)).toBe(3);
  });

  it('respects custom working hours, including a night shift that wraps midnight', () => {
    const early = makePerson({ name: 'E', tz: 'UTC', workStart: hm(7), workEnd: hm(15, 30) });
    expect(painFor(hm(7), 30, early)).toBe(0);
    expect(painFor(hm(15), 45, early)).toBe(1);
    const night = makePerson({ name: 'N', tz: 'UTC', workStart: hm(22), workEnd: hm(6) });
    expect(painFor(hm(23, 30), 60, night)).toBe(0);
    expect(painFor(hm(12), 60, night)).toBe(1);
  });
});

describe('a meeting that crosses midnight for one person', () => {
  it('scores sleeping hours and reads the local times across the date line', () => {
    const maya = makePerson({ name: 'Maya', tz: 'America/Los_Angeles' });
    // 07:30 UTC on 5 Jan 2027 = 23:30 on 4 Jan in San Francisco, 07:30 in London.
    const start = DateTime.fromISO('2027-01-05T07:30:00Z', { zone: 'utc' });
    const [mayaPain, tomPain] = slotPains(start, 60, [maya, london]);
    expect(mayaPain).toBe(3);
    expect(tomPain).toBe(1);
  });

  it('a hard limit is broken if any part of the meeting spills past it', () => {
    const p = makePerson({ name: 'P', tz: 'UTC', notAfter: hm(23) });
    expect(breaksLimit(hm(22), 60, p)).toBe(false);
    expect(breaksLimit(hm(22), 90, p)).toBe(true);
    expect(breaksLimit(hm(23, 30), 60, p)).toBe(true);
    const q = makePerson({ name: 'Q', tz: 'UTC', notBefore: hm(7) });
    expect(breaksLimit(hm(7), 60, q)).toBe(false);
    expect(breaksLimit(hm(6, 30), 60, q)).toBe(true);
    // 23:30–00:30 runs into the small hours of the next day, which is before 07:00.
    expect(breaksLimit(hm(23, 30), 60, q)).toBe(true);
  });
});
