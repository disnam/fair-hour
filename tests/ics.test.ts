import { describe, expect, it } from 'vitest';
import { DateTime } from 'luxon';
import { buildIcs } from '../src/lib/ics';
import { sampleSetup } from '../src/lib/sample';
import { solveFixed, solveRotation } from '../src/lib/solver';
import { makePerson, type Setup } from '../src/lib/types';

const toIcs = (iso: string) => DateTime.fromISO(iso, { zone: 'utc' }).toFormat("yyyyMMdd'T'HHmmss'Z'");
const now = DateTime.fromISO('2027-01-01T12:00:00Z', { zone: 'utc' });

describe('calendar file', () => {
  const s = sampleSetup('2027-01-04');
  const plan = solveRotation(s);
  const ics = buildIcs(s, plan, now);
  const lines = ics.split('\r\n');

  it('has one separate event per occurrence and no repeating rule', () => {
    expect((ics.match(/BEGIN:VEVENT/g) || []).length).toBe(plan.occurrences.length);
    expect(ics).not.toMatch(/RRULE/);
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(ics).toMatch(/VERSION:2.0/);
    expect(ics).toMatch(/PRODID:/);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('puts the right UTC start and end on each occurrence', () => {
    const starts = lines.filter((l) => l.startsWith('DTSTART:')).map((l) => l.slice(8));
    const ends = lines.filter((l) => l.startsWith('DTEND:')).map((l) => l.slice(6));
    expect(starts).toEqual(plan.occurrences.map((o) => toIcs(o.startUtc)));
    expect(ends).toEqual(plan.occurrences.map((o) => toIcs(o.endUtc)));
    for (const st of starts) expect(st).toMatch(/^\d{8}T\d{6}Z$/);
  });

  it('follows a daylight-saving change in UTC', () => {
    const tom = makePerson({ id: 't', name: 'Tom', tz: 'Europe/London' });
    const ana = makePerson({ id: 'a', name: 'Ana', tz: 'Europe/Paris' });
    const setup: Setup = {
      people: [tom, ana],
      meeting: { length: 30, every: 1, weekday: 1, count: 2, startDate: '2027-03-22', organiserId: 't' },
    };
    const fixed = solveFixed(setup);
    const out = buildIcs(setup, fixed, now);
    const starts = out.split('\r\n').filter((l) => l.startsWith('DTSTART:')).map((l) => l.slice(8));
    // Same London wall clock both weeks => one hour earlier in UTC after the clocks go forward.
    const [a, b] = starts.map((x) => DateTime.fromFormat(x, "yyyyMMdd'T'HHmmss'Z'", { zone: 'utc' }));
    expect(b.diff(a, 'hours').hours).toBe(7 * 24 - 1);
  });

  it('keeps lines within 75 octets and uses unique ids', () => {
    for (const l of lines) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    const uids = lines.filter((l) => l.startsWith('UID:'));
    expect(new Set(uids).size).toBe(plan.occurrences.length);
  });

  it('skips impossible occurrences', () => {
    const a = makePerson({ id: 'a', name: 'Ana', tz: 'Europe/London', notAfter: 600 });
    const b = makePerson({ id: 'b', name: 'Ben', tz: 'Europe/London', notBefore: 660 });
    const bad: Setup = { people: [a, b], meeting: { ...s.meeting, organiserId: 'a' } };
    expect(buildIcs(bad, solveRotation(bad), now)).not.toMatch(/BEGIN:VEVENT/);
  });
});
