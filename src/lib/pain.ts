import { DateTime, IANAZone } from 'luxon';
import type { Minutes, Pain, Person } from './types';

export const SLEEP_START = 23 * 60;
export const SLEEP_END = 6 * 60;
const DAY = 24 * 60;

function inRange(m: Minutes, start: Minutes, end: Minutes): boolean {
  // Half-open [start, end), wrapping past midnight when end <= start.
  if (start === end) return false;
  return start < end ? m >= start && m < end : m >= start || m < end;
}

/** Pain of a single local minute for a person. */
export function bandAt(minute: Minutes, person: Person): Pain {
  const m = ((minute % DAY) + DAY) % DAY;
  if (inRange(m, person.workStart, person.workEnd)) return 0;
  if (inRange(m, SLEEP_START, SLEEP_END)) return 3;
  return 1;
}

/** Worst band touched by a meeting starting at a local minute. */
export function painFor(localStart: Minutes, length: number, person: Person): Pain {
  let worst: Pain = 0;
  for (let i = 0; i < length; i++) {
    const b = bandAt(localStart + i, person);
    if (b > worst) worst = b;
    if (worst === 3) break;
  }
  return worst;
}

/** True if any minute of the meeting falls before notBefore or at/after notAfter (local). */
export function breaksLimit(localStart: Minutes, length: number, person: Person): boolean {
  if (person.notBefore == null && person.notAfter == null) return false;
  for (let i = 0; i < length; i++) {
    const m = (localStart + i) % DAY;
    if (person.notBefore != null && m < person.notBefore) return true;
    if (person.notAfter != null && m >= person.notAfter) return true;
  }
  return false;
}

const zones = new Map<string, IANAZone>();
const blocks = new Map<string, number | null>();
const BLOCK = 6 * 60 * 60_000;

function rawOffset(ms: number, tz: string): number {
  let zone = zones.get(tz);
  if (!zone) zones.set(tz, (zone = IANAZone.create(tz)));
  return zone.offset(ms);
}

/**
 * UTC offset in minutes for a zone at an instant, from the IANA rules for that exact date.
 * Offsets only change at clock changes, so a 6-hour block with the same offset at both ends is cached;
 * a block that contains a change is looked up exactly every time.
 */
export function offsetAt(ms: number, tz: string): number {
  const b = Math.floor(ms / BLOCK);
  const key = `${tz}|${b}`;
  let off = blocks.get(key);
  if (off === undefined) {
    const a = rawOffset(b * BLOCK, tz);
    const z = rawOffset((b + 1) * BLOCK - 1, tz);
    off = a === z ? a : null;
    if (blocks.size > 100_000) blocks.clear();
    blocks.set(key, off);
  }
  return off ?? rawOffset(ms, tz);
}

export function localMinutes(instant: DateTime | number, tz: string): Minutes {
  const ms = typeof instant === 'number' ? instant : instant.toMillis();
  const utcMinutes = Math.floor(ms / 60_000);
  return (((utcMinutes + offsetAt(ms, tz)) % DAY) + DAY) % DAY;
}

export function slotPains(startUtc: DateTime | number, length: number, people: Person[]): Pain[] {
  return people.map((p) => painFor(localMinutes(startUtc, p.tz), length, p));
}

export function slotBreaks(startUtc: DateTime | number, length: number, people: Person[]): number[] {
  const out: number[] = [];
  people.forEach((p, i) => {
    if (breaksLimit(localMinutes(startUtc, p.tz), length, p)) out.push(i);
  });
  return out;
}

/** Epoch ms for a wall-clock time on a date in a zone, or null when that time is skipped by a clock change. */
export function wallClockToMs(date: string, minutes: Minutes, tz: string): number | null {
  const [y, mo, d] = date.split('-').map(Number);
  const local = Date.UTC(y, mo - 1, d, 0, minutes);
  let ts = local - offsetAt(local, tz) * 60_000;
  const off2 = offsetAt(ts, tz);
  ts = local - off2 * 60_000;
  if (ts + offsetAt(ts, tz) * 60_000 !== local) return null;
  return ts;
}
