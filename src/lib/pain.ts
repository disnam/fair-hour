import { DateTime } from 'luxon';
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

export function localMinutes(instant: DateTime, tz: string): Minutes {
  const d = instant.setZone(tz);
  return d.hour * 60 + d.minute;
}

export function slotPains(startUtc: DateTime, length: number, people: Person[]): Pain[] {
  return people.map((p) => painFor(localMinutes(startUtc, p.tz), length, p));
}

export function slotBreaks(startUtc: DateTime, length: number, people: Person[]): number[] {
  const out: number[] = [];
  people.forEach((p, i) => {
    if (breaksLimit(localMinutes(startUtc, p.tz), length, p)) out.push(i);
  });
  return out;
}
