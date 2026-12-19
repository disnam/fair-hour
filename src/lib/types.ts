/** Minutes after local midnight, 0–1440. */
export type Minutes = number;

export type Person = {
  id: string;
  name: string;
  city: string;
  country: string;
  /** IANA time zone, e.g. "Europe/London". */
  tz: string;
  workStart: Minutes;
  workEnd: Minutes;
  /** Hard limit: the meeting may not touch any local time before this. */
  notBefore: Minutes | null;
  /** Hard limit: the meeting must be over by this local time. */
  notAfter: Minutes | null;
};

export type MeetingLength = 30 | 45 | 60 | 90;
export const MEETING_LENGTHS: MeetingLength[] = [30, 45, 60, 90];

export type Meeting = {
  length: MeetingLength;
  /** 1 = weekly, 2 = every two weeks. */
  every: 1 | 2;
  /** ISO weekday in the organiser's time zone, Monday = 1 … Sunday = 7. */
  weekday: number;
  count: number;
  /** ISO date; the first occurrence is the first matching weekday on or after it. */
  startDate: string;
  organiserId: string;
};

export type Setup = { people: Person[]; meeting: Meeting };

export type Pain = 0 | 1 | 3;

export type Occurrence = {
  index: number;
  /** Date in the organiser's zone, ISO. */
  date: string;
  /** ISO instants in UTC. Empty strings when impossible. */
  startUtc: string;
  endUtc: string;
  pains: Pain[];
  /** Indices of the people who took the worst of this slot (only when it hurt). */
  worst: number[];
  impossible: boolean;
  /** True when the only way to fit the limits gave someone sleeping hours twice running. */
  forcedRepeat: boolean;
  /** Plain sentence when the slot is impossible. */
  reason: string | null;
};

export type Plan = {
  kind: 'fixed' | 'rotation';
  occurrences: Occurrence[];
  totals: number[];
  /** Percentage of the team's total pain, per person. All zero when no one hurts. */
  shares: number[];
  /** Highest share minus lowest share, percentage points. */
  spread: number;
  impossible: boolean;
  message: string | null;
  /** Fixed plan only: the start in the organiser's local time. */
  fixedStart?: Minutes;
};

export const MIN_PEOPLE = 2;
export const MAX_PEOPLE = 12;
export const DEFAULT_WORK_START = 9 * 60;
export const DEFAULT_WORK_END = 18 * 60;

let counter = 0;
export function newId(): string {
  counter += 1;
  return `p${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function makePerson(p: Partial<Person> & { name: string; tz: string }): Person {
  return {
    id: p.id ?? newId(),
    name: p.name,
    city: p.city ?? p.tz.split('/').pop()!.replace(/_/g, ' '),
    country: p.country ?? '',
    tz: p.tz,
    workStart: p.workStart ?? DEFAULT_WORK_START,
    workEnd: p.workEnd ?? DEFAULT_WORK_END,
    notBefore: p.notBefore ?? null,
    notAfter: p.notAfter ?? null,
  };
}
