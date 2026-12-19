import { describe, expect, it } from 'vitest';
import { DateTime } from 'luxon';
import { solveFixed, solveRotation, occurrenceDates } from '../src/lib/solver';
import { breaksLimit } from '../src/lib/pain';
import { makePerson, type Setup, type Person } from '../src/lib/types';
import { sampleSetup } from '../src/lib/sample';

const hm = (h: number, m = 0) => h * 60 + m;
const localMinutes = (iso: string, tz: string) => {
  const d = DateTime.fromISO(iso, { zone: 'utc' }).setZone(tz);
  return d.hour * 60 + d.minute;
};

function noSleepTwiceInARow(setup: Setup, pains: number[][]) {
  for (let i = 1; i < pains.length; i++) {
    for (let p = 0; p < setup.people.length; p++) {
      if (pains[i][p] === 3 && pains[i - 1][p] === 3) return false;
    }
  }
  return true;
}

describe('occurrence dates', () => {
  it('weekly and fortnightly on the chosen weekday from the first matching day', () => {
    const s = sampleSetup('2027-01-01'); // a Friday
    s.meeting.weekday = 2; // Tuesday
    expect(occurrenceDates(s.meeting).slice(0, 3)).toEqual(['2027-01-05', '2027-01-12', '2027-01-19']);
    s.meeting.every = 2;
    expect(occurrenceDates(s.meeting).slice(0, 3)).toEqual(['2027-01-05', '2027-01-19', '2027-02-02']);
  });
});

describe('a week where clocks change in London but not Karachi', () => {
  // UK clocks go forward on Sunday 28 March 2027. Pakistan has no daylight saving.
  const tom = makePerson({ id: 't', name: 'Tom', city: 'London', tz: 'Europe/London' });
  const ayesha = makePerson({ id: 'a', name: 'Ayesha', city: 'Karachi', tz: 'Asia/Karachi' });
  const setup: Setup = {
    people: [ayesha, tom],
    meeting: { length: 60, every: 1, weekday: 1, count: 2, startDate: '2027-03-22', organiserId: 'a' },
  };

  it('each occurrence is converted on its real date', () => {
    const plan = solveFixed(setup);
    expect(plan.occurrences.map((o) => o.date)).toEqual(['2027-03-22', '2027-03-29']);
    const [a, b] = plan.occurrences;
    // Same Karachi wall-clock time both weeks (the organiser keeps the slot).
    expect(localMinutes(a.startUtc, 'Asia/Karachi')).toBe(localMinutes(b.startUtc, 'Asia/Karachi'));
    // London moves by one hour across the change.
    expect(localMinutes(b.startUtc, 'Europe/London') - localMinutes(a.startUtc, 'Europe/London')).toBe(60);
  });

  it('the pain score follows the shift', () => {
    // Fixed at 13:30 Karachi = 08:30 London (GMT) then 09:30 London (BST).
    const plan = solveRotation(setup);
    for (const o of plan.occurrences) {
      for (const [i, p] of setup.people.entries()) {
        const m = localMinutes(o.startUtc, p.tz);
        const inside = m >= p.workStart && m + 60 <= p.workEnd;
        if (inside) expect(o.pains[i]).toBe(0);
      }
    }
    const pk = DateTime.fromISO('2027-03-22T13:30', { zone: 'Asia/Karachi' });
    const pk2 = DateTime.fromISO('2027-03-29T13:30', { zone: 'Asia/Karachi' });
    expect(pk.setZone('Europe/London').toFormat('HH:mm')).toBe('08:30');
    expect(pk2.setZone('Europe/London').toFormat('HH:mm')).toBe('09:30');
  });
});

describe('hard limits', () => {
  it('are never broken by the rotation or the fixed slot', () => {
    const s = sampleSetup('2027-01-04');
    s.people[2].notAfter = hm(21); // Ayesha: never after 21:00
    s.people[3].notBefore = hm(7); // Liam: never before 07:00
    s.people[0].notBefore = hm(6, 30); // Maya: never before 06:30
    for (const plan of [solveRotation(s), solveFixed(s)]) {
      expect(plan.impossible).toBe(false);
      for (const o of plan.occurrences) {
        s.people.forEach((p) => {
          expect(breaksLimit(localMinutes(o.startUtc, p.tz), s.meeting.length, p)).toBe(false);
        });
      }
    }
  });

  it('says so plainly when limits make a slot impossible', () => {
    const a = makePerson({ id: 'a', name: 'Ana', tz: 'Europe/London', notAfter: hm(10) });
    const b = makePerson({ id: 'b', name: 'Ben', tz: 'Europe/London', notBefore: hm(11) });
    const s: Setup = {
      people: [a, b],
      meeting: { length: 60, every: 1, weekday: 3, count: 3, startDate: '2027-01-04', organiserId: 'a' },
    };
    const plan = solveRotation(s);
    expect(plan.impossible).toBe(true);
    expect(plan.occurrences.every((o) => o.impossible)).toBe(true);
    expect(plan.message).toMatch(/Ana/);
    expect(plan.message).toMatch(/Ben/);
    expect(solveFixed(s).impossible).toBe(true);
  });
});

describe('team sizes', () => {
  it('two people with an overlap get a painless meeting every time', () => {
    const s: Setup = {
      people: [
        makePerson({ id: 'm', name: 'Maya', tz: 'America/Los_Angeles' }),
        makePerson({ id: 't', name: 'Tom', tz: 'Europe/London' }),
      ],
      meeting: { length: 60, every: 1, weekday: 2, count: 8, startDate: '2027-01-04', organiserId: 'm' },
    };
    const plan = solveRotation(s);
    expect(plan.totals).toEqual([0, 0]);
    expect(plan.spread).toBe(0);
  });

  it('two people with no overlap take turns', () => {
    const s: Setup = {
      people: [
        makePerson({ id: 'm', name: 'Maya', tz: 'America/Los_Angeles' }),
        makePerson({ id: 'a', name: 'Ayesha', tz: 'Asia/Karachi' }),
      ],
      meeting: { length: 60, every: 1, weekday: 2, count: 8, startDate: '2027-01-04', organiserId: 'm' },
    };
    const plan = solveRotation(s);
    const fixed = solveFixed(s);
    expect(Math.abs(plan.totals[0] - plan.totals[1])).toBeLessThanOrEqual(1);
    expect(plan.spread).toBeLessThan(fixed.spread);
  });

  it('twelve people: every occurrence planned, limits kept, fairer than fixed', () => {
    const cities: [string, string][] = [
      ['San Francisco', 'America/Los_Angeles'], ['Denver', 'America/Denver'], ['New York', 'America/New_York'],
      ['São Paulo', 'America/Sao_Paulo'], ['London', 'Europe/London'], ['Berlin', 'Europe/Berlin'],
      ['Nairobi', 'Africa/Nairobi'], ['Karachi', 'Asia/Karachi'], ['Kolkata', 'Asia/Kolkata'],
      ['Singapore', 'Asia/Singapore'], ['Tokyo', 'Asia/Tokyo'], ['Sydney', 'Australia/Sydney'],
    ];
    const people: Person[] = cities.map(([city, tz], i) =>
      makePerson({
        id: `p${i}`, name: `Person ${i + 1}`, city, tz,
        notBefore: i === 0 ? hm(6, 30) : null,
        notAfter: i === 7 ? hm(22) : null,
      }),
    );
    const s: Setup = {
      people,
      meeting: { length: 45, every: 1, weekday: 4, count: 12, startDate: '2027-01-04', organiserId: 'p4' },
    };
    const t0 = Date.now();
    const plan = solveRotation(s);
    expect(Date.now() - t0).toBeLessThan(1500);
    const fixed = solveFixed(s);
    expect(plan.impossible).toBe(false);
    expect(plan.occurrences).toHaveLength(12);
    for (const o of plan.occurrences) {
      people.forEach((p) => expect(breaksLimit(localMinutes(o.startUtc, p.tz), 45, p)).toBe(false));
    }
    expect(Math.max(...plan.totals)).toBeLessThan(Math.max(...fixed.totals));
    expect(plan.spread).toBeLessThan(fixed.spread);
  });
});

describe('ties on the highest running total', () => {
  it('still rotate the bad slot instead of repeating the cheapest one forever', () => {
    // With Ayesha limited, the cheapest slot always costs Maya, Tom and Ngozi one point each.
    // Comparing the next-highest totals on a tie lets Liam and Ayesha take a turn.
    const s = sampleSetup('2027-01-04');
    s.people[2].notAfter = hm(22);
    s.people.push(makePerson({ id: 'ngozi', name: 'Ngozi', city: 'Lagos', tz: 'Africa/Lagos' }));
    const plan = solveRotation(s);
    const fixed = solveFixed(s);
    expect(fixed.spread).toBeGreaterThan(30);
    expect(plan.spread).toBeLessThan(fixed.spread / 3);
    expect(plan.totals.every((t) => t > 0)).toBe(true);
  });
});

describe('the sample team', () => {
  const s = sampleSetup('2027-01-04');
  const before = solveFixed(s);
  const after = solveRotation(s);

  it('is Maya, Tom, Ayesha and Liam with a weekly 60-minute meeting', () => {
    expect(s.people.map((p) => p.name)).toEqual(['Maya', 'Tom', 'Ayesha', 'Liam']);
    expect(s.meeting.length).toBe(60);
    expect(s.meeting.every).toBe(1);
    expect(s.meeting.count).toBe(8);
  });

  it('rotation shrinks the gap between the highest and lowest share a lot', () => {
    console.log(
      `[sample] fixed slot spread: ${before.spread.toFixed(1)} pts (shares ${before.shares.map((x) => x.toFixed(1)).join(', ')}); ` +
        `rotated spread: ${after.spread.toFixed(1)} pts (shares ${after.shares.map((x) => x.toFixed(1)).join(', ')})`,
    );
    expect(before.spread).toBeGreaterThan(40);
    expect(after.spread).toBeLessThan(before.spread / 4);
    expect(Math.max(...after.totals)).toBeLessThan(Math.max(...before.totals));
  });

  it('no one gets sleeping hours twice in a row', () => {
    expect(noSleepTwiceInARow(s, after.occurrences.map((o) => o.pains))).toBe(true);
  });
});

describe('sleeping hours twice in a row', () => {
  it('only happens when hard limits force it, and then it is flagged', () => {
    // Four "never before 06:00" limits around the globe leave only about two hours of legal starts.
    const zones = ['America/Los_Angeles', 'America/Sao_Paulo', 'Africa/Nairobi', 'Asia/Singapore', 'Asia/Tokyo', 'Australia/Sydney'];
    const people = zones.map((tz, i) => makePerson({ id: `z${i}`, name: `P${i}`, tz, notBefore: i < 4 ? hm(6) : null }));
    const s: Setup = { people, meeting: { length: 45, every: 1, weekday: 4, count: 6, startDate: '2027-01-04', organiserId: 'z0' } };
    const plan = solveRotation(s);
    expect(plan.impossible).toBe(false);
    for (let i = 1; i < plan.occurrences.length; i++) {
      const repeat = plan.occurrences[i].pains.some((p, k) => p === 3 && plan.occurrences[i - 1].pains[k] === 3);
      if (repeat) expect(plan.occurrences[i].forcedRepeat).toBe(true);
    }
    expect(plan.occurrences.some((o) => o.forcedRepeat)).toBe(true);
  });
});
