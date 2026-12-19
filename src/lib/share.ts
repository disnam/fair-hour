import { IANAZone } from 'luxon';
import { MAX_PEOPLE, MEETING_LENGTHS, MIN_PEOPLE, type Meeting, type MeetingLength, type Person, type Setup } from './types';

/**
 * The whole setup lives in a compact, versioned JSON array, UTF-8 encoded and then base64url'd,
 * so a link can rebuild the schedule with no server.
 */
type Wire = {
  v: 1;
  m: [number, number, number, number, string, number];
  p: [string, string, string, string, number, number, number, number][];
};

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  const bin = atob(b64);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export function encodeSetup(setup: Setup): string {
  const orgIndex = Math.max(0, setup.people.findIndex((p) => p.id === setup.meeting.organiserId));
  const m = setup.meeting;
  const wire: Wire = {
    v: 1,
    m: [m.length, m.every, m.weekday, m.count, m.startDate, orgIndex],
    p: setup.people.map((p) => [p.name, p.city, p.country, p.tz, p.workStart, p.workEnd, p.notBefore ?? -1, p.notAfter ?? -1]),
  };
  return toBase64Url(new TextEncoder().encode(JSON.stringify(wire)));
}

export type DecodeResult = { ok: true; setup: Setup } | { ok: false; error: string };

const DAMAGED = 'This share link looks damaged or incomplete, so the sample team is shown instead.';
const isMinute = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= 1440;

export function decodeSetup(code: string): DecodeResult {
  let wire: Wire;
  try {
    if (!code) return { ok: false, error: DAMAGED };
    wire = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(fromBase64Url(code)));
  } catch {
    return { ok: false, error: DAMAGED };
  }
  if (!wire || wire.v !== 1 || !Array.isArray(wire.m) || !Array.isArray(wire.p)) return { ok: false, error: DAMAGED };
  const [length, every, weekday, count, startDate, orgIndex] = wire.m;
  if (
    !MEETING_LENGTHS.includes(length as MeetingLength) ||
    (every !== 1 && every !== 2) ||
    !(Number.isInteger(weekday) && weekday >= 1 && weekday <= 7) ||
    !(Number.isInteger(count) && count >= 1 && count <= 52) ||
    typeof startDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)
  ) {
    return { ok: false, error: DAMAGED };
  }
  if (wire.p.length < MIN_PEOPLE || wire.p.length > MAX_PEOPLE) {
    return { ok: false, error: `A team needs ${MIN_PEOPLE} to ${MAX_PEOPLE} people; this link has ${wire.p.length}. The sample team is shown instead.` };
  }
  const people: Person[] = [];
  for (const [i, row] of wire.p.entries()) {
    if (!Array.isArray(row) || row.length !== 8) return { ok: false, error: DAMAGED };
    const [name, city, country, tz, ws, we, nb, na] = row;
    if (typeof name !== 'string' || typeof city !== 'string' || typeof country !== 'string') return { ok: false, error: DAMAGED };
    if (typeof tz !== 'string' || !IANAZone.isValidZone(tz)) {
      return { ok: false, error: `This link uses a time zone this browser doesn't know (${String(tz)}). The sample team is shown instead.` };
    }
    if (!isMinute(ws) || !isMinute(we) || !(nb === -1 || isMinute(nb)) || !(na === -1 || isMinute(na))) {
      return { ok: false, error: DAMAGED };
    }
    people.push({
      id: `p${i}`, name: name.slice(0, 40), city, country, tz,
      workStart: ws, workEnd: we, notBefore: nb === -1 ? null : nb, notAfter: na === -1 ? null : na,
    });
  }
  const organiser = people[Number.isInteger(orgIndex) && orgIndex >= 0 && orgIndex < people.length ? orgIndex : 0];
  const meeting: Meeting = { length: length as MeetingLength, every: every as 1 | 2, weekday, count, startDate, organiserId: organiser.id };
  return { ok: true, setup: { people, meeting } };
}

export const SHARE_KEY = 'team';

export function shareUrl(setup: Setup, base: string): string {
  return `${base.split('#')[0]}#${SHARE_KEY}=${encodeSetup(setup)}`;
}

export function readHash(hash: string): string | null {
  const m = new RegExp(`[#&]${SHARE_KEY}=([A-Za-z0-9_-]*)`).exec(hash);
  return m ? m[1] : null;
}
