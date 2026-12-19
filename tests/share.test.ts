import { describe, expect, it } from 'vitest';
import { decodeSetup, encodeSetup } from '../src/lib/share';
import { sampleSetup } from '../src/lib/sample';
import { solveRotation } from '../src/lib/solver';

describe('share link', () => {
  it('round-trips the whole setup to an identical schedule', () => {
    const s = sampleSetup('2027-01-04');
    s.meeting.organiserId = 'ayesha';
    s.people[2].notAfter = 22 * 60;
    s.people[1].workStart = 8 * 60 + 30;
    s.meeting.length = 45;
    s.meeting.every = 2;
    const code = encodeSetup(s);
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
    const back = decodeSetup(code);
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    const { organiserId: a, ...meetingBack } = back.setup.meeting;
    const { organiserId: b, ...meetingSent } = s.meeting;
    expect(meetingBack).toEqual(meetingSent);
    expect(back.setup.people.findIndex((p) => p.id === a)).toBe(s.people.findIndex((p) => p.id === b));
    expect(back.setup.people.map(({ id: _id, ...rest }) => rest)).toEqual(s.people.map(({ id: _id, ...rest }) => rest));
    expect(solveRotation(back.setup).occurrences).toEqual(solveRotation(s).occurrences);
  });

  it('copes with names in any script', () => {
    const s = sampleSetup('2027-01-04');
    s.people[0].name = 'Zoë Ñúñez 李';
    const back = decodeSetup(encodeSetup(s));
    expect(back.ok && back.setup.people[0].name).toBe('Zoë Ñúñez 李');
  });

  it('rejects a damaged link with a plain message', () => {
    for (const bad of ['', 'not-a-real-link', encodeSetup(sampleSetup('2027-01-04')).slice(0, 20)]) {
      const r = decodeSetup(bad);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error.length).toBeGreaterThan(10);
    }
  });
});

import { makePerson, type Setup } from '../src/lib/types';
import { feedPath } from '../src/lib/feed';
import { CITIES } from '../src/lib/cities';

describe('short links (calendar apps reject long ones)', () => {
  const twelve = (): Setup => {
    const picks = ['San Francisco', 'New York', 'Sao Paulo', 'London', 'Berlin', 'Lagos', 'Nairobi', 'Karachi', 'Mumbai', 'Singapore', 'Tokyo', 'Sydney'];
    const people = picks.map((name, i) => {
      const c = CITIES.find((x) => x.city === name)!;
      return makePerson({ id: `p${i}`, name: `Teammate ${i + 1}`, city: c.city, country: c.country, tz: c.tz, notAfter: i === 3 ? 22 * 60 : null });
    });
    return { people, meeting: { length: 90, every: 2, weekday: 5, count: 52, startDate: '2027-03-01', organiserId: 'p0' } };
  };

  it('a twelve-person calendar link stays well under 330 characters', () => {
    const url = `https://fair-hour.netlify.app${feedPath(twelve())}`;
    expect(url.length).toBeLessThan(330);
  });

  it('the sample team link is much shorter than before', () => {
    expect(encodeSetup(sampleSetup('2027-01-04')).length).toBeLessThan(120);
  });

  it('a twelve-person setup round-trips to the same schedule', () => {
    const s = twelve();
    const back = decodeSetup(encodeSetup(s));
    expect(back.ok).toBe(true);
    if (back.ok) expect(solveRotation(back.setup).occurrences).toEqual(solveRotation(s).occurrences);
  });

  it('old long links still open', () => {
    const old =
      'eyJ2IjoxLCJtIjpbNjAsMSwyLDgsIjIwMjctMDEtMDQiLDBdLCJwIjpbWyJNYXlhIiwiU2FuIEZyYW5jaXNjbyIsIlVuaXRlZCBTdGF0ZXMiLCJBbWVyaWNhL0xvc19BbmdlbGVzIiw1NDAsMTA4MCwtMSwtMV0sWyJUb20iLCJMb25kb24iLCJVbml0ZWQgS2luZ2RvbSIsIkV1cm9wZS9Mb25kb24iLDU0MCwxMDgwLC0xLC0xXSxbIkF5ZXNoYSIsIkthcmFjaGkiLCJQYWtpc3RhbiIsIkFzaWEvS2FyYWNoaSIsNTQwLDEwODAsLTEsLTFdLFsiTGlhbSIsIlN5ZG5leSIsIkF1c3RyYWxpYSIsIkF1c3RyYWxpYS9TeWRuZXkiLDU0MCwxMDgwLC0xLC0xXV19';
    const r = decodeSetup(old);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.setup.people.map((p) => p.city)).toEqual(['San Francisco', 'London', 'Karachi', 'Sydney']);
  });

  it('falls back to the long form for anything the short form cannot hold, without losing data', () => {
    const s = sampleSetup('2027-01-04');
    s.people[0].workStart = 9 * 60 + 7; // not a 15-minute step
    s.people[1] = { ...s.people[1], city: 'Atlantis', country: 'Nowhere' }; // not in the bundled list
    const back = decodeSetup(encodeSetup(s));
    expect(back.ok && back.setup.people[0].workStart).toBe(9 * 60 + 7);
    expect(back.ok && back.setup.people[1].city).toBe('Atlantis');
  });

  it('rejects a damaged short link', () => {
    const code = encodeSetup(sampleSetup('2027-01-04'));
    expect(decodeSetup(code.slice(0, 12)).ok).toBe(false);
    expect(decodeSetup(code[0] + code.slice(5)).ok).toBe(false);
  });

  it('uses only letters and digits, because Google Calendar rejects feed links with - or _', () => {
    const fallback = sampleSetup('2027-01-04');
    fallback.people[1] = { ...fallback.people[1], city: 'Atlantis', country: 'Nowhere' };
    for (const s of [sampleSetup('2027-01-04'), twelve(), fallback]) {
      expect(encodeSetup(s)).toMatch(/^[A-Za-z0-9]+$/);
    }
  });

  it('short links made before the letters-and-digits change still open', () => {
    const r = decodeSetup('2CggJ8QAFAJUkSP__BE1heWEAEiRI__8DVG9tAAYkSP__BkF5ZXNoYQAjJEj__wRMaWFtACokSP__BU5nb3ppFw');
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.setup.people.map((p) => p.name)).toEqual(['Maya', 'Tom', 'Ayesha', 'Liam', 'Ngozi']);
  });
});
