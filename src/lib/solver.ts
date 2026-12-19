import { DateTime } from 'luxon';
import { slotBreaks, slotPains } from './pain';
import { formatClock } from './format';
import type { Meeting, Minutes, Occurrence, Pain, Person, Plan, Setup } from './types';

const SLOTS_PER_DAY = 48;

export function organiserOf(setup: Setup): Person {
  return setup.people.find((p) => p.id === setup.meeting.organiserId) ?? setup.people[0];
}

/** ISO dates of each occurrence, in the organiser's calendar. */
export function occurrenceDates(meeting: Meeting): string[] {
  let d = DateTime.fromISO(meeting.startDate, { zone: 'utc' });
  if (!d.isValid) d = DateTime.utc().startOf('day');
  const shift = (meeting.weekday - d.weekday + 7) % 7;
  d = d.plus({ days: shift });
  const out: string[] = [];
  for (let i = 0; i < meeting.count; i++) out.push(d.plus({ weeks: i * meeting.every }).toISODate()!);
  return out;
}

/** The instant for a local wall-clock time on a date, or null if that time does not exist (clocks jump). */
export function instantAt(date: string, minutes: Minutes, tz: string): DateTime | null {
  const [y, mo, da] = date.split('-').map(Number);
  const h = Math.floor(minutes / 60);
  const mi = minutes % 60;
  const d = DateTime.fromObject({ year: y, month: mo, day: da, hour: h, minute: mi }, { zone: tz });
  if (!d.isValid || d.hour !== h || d.minute !== mi || d.day !== da) return null;
  return d.toUTC();
}

type Candidate = { local: Minutes; start: DateTime; pains: Pain[]; breaks: number[] };

function candidates(date: string, setup: Setup, tz: string): Candidate[] {
  const out: Candidate[] = [];
  const seen = new Set<number>();
  for (let i = 0; i < SLOTS_PER_DAY; i++) {
    const local = i * 30;
    const start = instantAt(date, local, tz);
    if (!start || seen.has(start.toMillis())) continue;
    seen.add(start.toMillis());
    out.push({
      local,
      start,
      pains: slotPains(start, setup.meeting.length, setup.people),
      breaks: slotBreaks(start, setup.meeting.length, setup.people),
    });
  }
  return out;
}

function worstOf(pains: Pain[]): number[] {
  const max = Math.max(...pains);
  if (max === 0) return [];
  return pains.flatMap((p, i) => (p === max ? [i] : []));
}

function limitText(p: Person): string {
  const parts: string[] = [];
  if (p.notBefore != null) parts.push(`never before ${formatClock(p.notBefore)}`);
  if (p.notAfter != null) parts.push(`never after ${formatClock(p.notAfter)}`);
  return `${p.name} (${parts.join(', ')})`;
}

function joinNames(xs: string[]): string {
  if (xs.length <= 1) return xs.join('');
  return `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
}

/** A plain sentence saying whose hard limits clash, when no start time is possible. */
export function explainImpossible(cands: Candidate[], people: Person[], length: number): string {
  // Someone whose own limits leave no room at all.
  const alone = people.filter((_, i) => cands.every((c) => c.breaks.includes(i)));
  if (alone.length) {
    return `${joinNames(alone.map(limitText))} leave${alone.length === 1 ? 's' : ''} no room for a ${length}-minute meeting. Widen ${alone.length === 1 ? 'that limit' : 'those limits'}.`;
  }
  const pairs: string[] = [];
  for (let i = 0; i < people.length; i++) {
    for (let j = i + 1; j < people.length; j++) {
      if (cands.every((c) => c.breaks.includes(i) || c.breaks.includes(j))) {
        pairs.push(`${limitText(people[i])} and ${limitText(people[j])}`);
      }
    }
  }
  if (pairs.length) {
    return `No start time works: ${pairs.slice(0, 2).join('; ')} have no ${length} minutes in common. Loosen one of these limits.`;
  }
  const limited = people.filter((p) => p.notBefore != null || p.notAfter != null);
  return `Together, the hard limits of ${joinNames(limited.map((p) => p.name))} leave no ${length}-minute window. Loosen one of them.`;
}

function summarise(kind: Plan['kind'], occurrences: Occurrence[], n: number, message: string | null): Plan {
  const totals = new Array(n).fill(0);
  for (const o of occurrences) if (!o.impossible) o.pains.forEach((p, i) => (totals[i] += p));
  const sum = totals.reduce((a, b) => a + b, 0);
  const shares = totals.map((t) => (sum ? (t / sum) * 100 : 0));
  const spread = n ? Math.max(...shares) - Math.min(...shares) : 0;
  const impossible = occurrences.length > 0 && occurrences.every((o) => o.impossible);
  return { kind, occurrences, totals, shares, spread, impossible, message };
}

function impossibleOccurrence(index: number, date: string, n: number, reason: string): Occurrence {
  return {
    index, date, startUtc: '', endUtc: '', pains: new Array(n).fill(0), worst: [],
    impossible: true, forcedRepeat: false, reason,
  };
}

/**
 * Rotation: for each occurrence in order, choose the start that keeps the highest running total lowest
 * (then the second highest, and so on); ties go to the lowest total pain, then to not giving the same person the worst slot twice running.
 * A slot that puts someone in sleeping hours twice in a row is used only when nothing else fits the limits.
 */
export function solveRotation(setup: Setup): Plan {
  const { people, meeting } = setup;
  const n = people.length;
  const tz = organiserOf(setup).tz;
  const totals = new Array(n).fill(0);
  let prevWorst: number[] = [];
  let prevSleep: number[] = [];
  const occurrences: Occurrence[] = [];
  let message: string | null = null;
  let impossibleCount = 0;

  occurrenceDates(meeting).forEach((date, index) => {
    const all = candidates(date, setup, tz);
    const ok = all.filter((c) => c.breaks.length === 0);
    if (!ok.length) {
      const reason = explainImpossible(all, people, meeting.length);
      message ??= reason;
      impossibleCount += 1;
      occurrences.push(impossibleOccurrence(index, date, n, reason));
      return;
    }
    const sleepsAgain = (c: Candidate) => c.pains.some((p, i) => p === 3 && prevSleep.includes(i));
    const fresh = ok.filter((c) => !sleepsAgain(c));
    const pool = fresh.length ? fresh : ok;
    const scored = pool.map((c) => {
      const after = totals.map((t, i) => t + c.pains[i]);
      const worst = worstOf(c.pains);
      return {
        c,
        worst,
        max: Math.max(...after),
        desc: [...after].sort((a, b) => b - a),
        sum: c.pains.reduce((a: number, b) => a + b, 0),
        repeat: worst.filter((i) => prevWorst.includes(i)).length,
        squares: after.reduce((a, b) => a + b * b, 0),
      };
    });
    // Rule 1, applied all the way down: lowest highest total; if that ties, lowest second-highest, and so on.
    // Without this, a tie on the highest total falls straight to "lowest total pain", which can pick the
    // same cheap slot forever and never rotate (see the five-person test).
    const lexi = (a: number[], b: number[]) => {
      for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
      return 0;
    };
    scored.sort((a, b) => a.max - b.max || lexi(a.desc, b.desc) || a.sum - b.sum || a.repeat - b.repeat || a.squares - b.squares || a.c.local - b.c.local);
    const best = scored[0];
    best.c.pains.forEach((p, i) => (totals[i] += p));
    prevWorst = best.worst;
    prevSleep = best.c.pains.flatMap((p, i) => (p === 3 ? [i] : []));
    occurrences.push({
      index, date,
      startUtc: best.c.start.toISO()!,
      endUtc: best.c.start.plus({ minutes: meeting.length }).toISO()!,
      pains: best.c.pains, worst: best.worst,
      impossible: false, forcedRepeat: !fresh.length && sleepsAgain(best.c), reason: null,
    });
  });

  if (impossibleCount && impossibleCount < occurrences.length) {
    message = `${impossibleCount} of ${occurrences.length} meetings can't be placed. ${message}`;
  }
  return summarise('rotation', occurrences, n, message);
}

/** Before: the single fixed start (organiser's local time) with the lowest total pain over all occurrences. */
export function solveFixed(setup: Setup): Plan {
  const { people, meeting } = setup;
  const n = people.length;
  const tz = organiserOf(setup).tz;
  const dates = occurrenceDates(meeting);
  let best: { local: Minutes; occ: Occurrence[]; sum: number; max: number } | null = null;

  for (let i = 0; i < SLOTS_PER_DAY; i++) {
    const local = i * 30;
    const starts = dates.map((d) => instantAt(d, local, tz));
    if (starts.some((s) => !s)) continue;
    let feasible = true;
    const occ: Occurrence[] = [];
    const totals = new Array(n).fill(0);
    for (const [index, s] of (starts as DateTime[]).entries()) {
      if (slotBreaks(s, meeting.length, people).length) { feasible = false; break; }
      const pains = slotPains(s, meeting.length, people);
      pains.forEach((p, k) => (totals[k] += p));
      occ.push({
        index, date: dates[index], startUtc: s.toISO()!, endUtc: s.plus({ minutes: meeting.length }).toISO()!,
        pains, worst: worstOf(pains), impossible: false, forcedRepeat: false, reason: null,
      });
    }
    if (!feasible) continue;
    const sum = totals.reduce((a, b) => a + b, 0);
    const max = Math.max(...totals);
    if (!best || sum < best.sum || (sum === best.sum && max < best.max)) best = { local, occ, sum, max };
  }

  if (!best) {
    const reason = 'No single fixed time fits everyone\u2019s hard limits on every date.';
    return summarise('fixed', dates.map((d, i) => impossibleOccurrence(i, d, n, reason)), n, reason);
  }
  const plan = summarise('fixed', best.occ, n, null);
  plan.fixedStart = best.local;
  return plan;
}
