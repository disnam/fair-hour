import { DateTime } from 'luxon';
import type { Minutes, Pain, Person } from './types';

const pad = (n: number) => String(n).padStart(2, '0');

/** 24-hour clock, used for settings: "07:00". */
export function formatClock(m: Minutes): string {
  return `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
}

/** 12-hour clock, used for the schedule: "11:30 PM". */
export function formatTime12(d: DateTime): string {
  const h = d.hour % 12 === 0 ? 12 : d.hour % 12;
  return `${h}:${pad(d.minute)} ${d.hour < 12 ? 'AM' : 'PM'}`;
}

export function parseClock(v: string): Minutes | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(v.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  if (h > 24 || mi > 59 || (h === 24 && mi > 0)) return null;
  return h * 60 + mi;
}

export type LocalSlot = {
  time: string;
  abbr: string;
  weekday: string;
  dateLabel: string;
  /** -1, 0 or +1 days relative to the organiser's date. */
  dayShift: number;
  label: string;
  pain: Pain;
};

export function painWord(pain: Pain, localStart: Minutes, person: Person): string {
  if (pain === 0) return 'working hours';
  if (pain === 3) return localStart >= 12 * 60 ? 'past bedtime' : 'middle of the night';
  return localStart < person.workStart && localStart >= 4 * 60 ? 'early start' : 'evening call';
}

export function localSlot(startUtc: string, person: Person, pain: Pain, organiserDate: string): LocalSlot {
  const d = DateTime.fromISO(startUtc, { zone: 'utc' }).setZone(person.tz);
  const minutes = d.hour * 60 + d.minute;
  const base = DateTime.fromISO(organiserDate, { zone: 'utc' });
  const own = DateTime.fromISO(d.toISODate()!, { zone: 'utc' });
  const dayShift = Math.round(own.diff(base, 'days').days);
  const time = formatTime12(d);
  return {
    time,
    abbr: shortZone(d),
    weekday: d.toFormat('ccc'),
    dateLabel: d.toFormat('ccc d LLL'),
    dayShift,
    label: `${time}, ${painWord(pain, minutes, person)}`,
    pain,
  };
}

/** "GMT", "PST", or "GMT+5" when the browser has no short name. */
export function shortZone(d: DateTime): string {
  const s = d.toFormat('ZZZZ');
  return s.replace(/^UTC/, 'GMT');
}

export function formatDate(iso: string): string {
  return DateTime.fromISO(iso, { zone: 'utc' }).toFormat('ccc d LLL yyyy');
}

export function formatDateShort(iso: string): string {
  return DateTime.fromISO(iso, { zone: 'utc' }).toFormat('ccc d LLL');
}
