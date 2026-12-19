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
