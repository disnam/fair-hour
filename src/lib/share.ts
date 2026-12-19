import { IANAZone } from 'luxon';
import { CITIES } from './cities';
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

function fromBase64Url(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  const bin = atob(b64);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/**
 * Letters and digits only (base62). Google Calendar refuses feed links containing - or _,
 * so new codes never use base64url. A leading 1 byte keeps any leading zero bytes.
 */
const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

function toBase62(bytes: Uint8Array): string {
  let n = 1n;
  for (const b of bytes) n = (n << 8n) | BigInt(b);
  let out = '';
  while (n > 0n) {
    out = B62[Number(n % 62n)] + out;
    n /= 62n;
  }
  return out;
}

function fromBase62(s: string): Uint8Array {
  if (!/^[0-9A-Za-z]+$/.test(s)) throw new Error('bad');
  let n = 0n;
  for (const c of s) n = n * 62n + BigInt(B62.indexOf(c));
  const out: number[] = [];
  while (n > 1n) {
    out.unshift(Number(n & 0xffn));
    n >>= 8n;
  }
  if (n !== 1n) throw new Error('bad');
  return Uint8Array.from(out);
}

function wireJson(setup: Setup): string {
  const orgIndex = Math.max(0, setup.people.findIndex((p) => p.id === setup.meeting.organiserId));
  const m = setup.meeting;
  const wire: Wire = {
    v: 1,
    m: [m.length, m.every, m.weekday, m.count, m.startDate, orgIndex],
    p: setup.people.map((p) => [p.name, p.city, p.country, p.tz, p.workStart, p.workEnd, p.notBefore ?? -1, p.notAfter ?? -1]),
  };
  return JSON.stringify(wire);
}

export type DecodeResult = { ok: true; setup: Setup } | { ok: false; error: string };

const DAMAGED = 'This share link looks damaged or incomplete, so the sample team is shown instead.';
const isMinute = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= 1440;

function decodeV1(code: string): DecodeResult {
  return decodeV1Bytes(() => fromBase64Url(code));
}

function decodeV1Bytes(read: () => Uint8Array): DecodeResult {
  let wire: Wire;
  try {
    const bytes = read();
    if (!bytes.length) return { ok: false, error: DAMAGED };
    wire = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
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

/* ---------- Short form (v2) ----------
 * Calendar apps reject long subscription links (Google refused a 532-character one), so links are packed:
 * "2" + base64url of bytes. Cities are an index into the bundled list, times are 15-minute steps.
 * Anything that doesn't fit (a city not in the list, an odd minute) falls back to the long JSON form.
 * Layout: [len|every|weekday] [count] [days since 2020 hi] [lo] [organiser] [people]
 *         per person: [city hi] [lo] [workStart] [workEnd] [notBefore|255] [notAfter|255] [name bytes] [name...]
 *         then one checksum byte.
 */
const EPOCH = Date.UTC(2020, 0, 1);
const DAY_MS = 86_400_000;
const NONE = 255;
const cityIndex = new Map(CITIES.map((c, i) => [`${c.city}|${c.country}|${c.tz}`, i]));
const enc = new TextEncoder();

function checksum(bytes: number[]): number {
  return bytes.reduce((a, b, i) => (a + b * (i + 1)) % 251, 7);
}

function packV2(setup: Setup): Uint8Array | null {
  const m = setup.meeting;
  const lenIdx = MEETING_LENGTHS.indexOf(m.length);
  const [y, mo, d] = m.startDate.split('-').map(Number);
  const days = Math.round((Date.UTC(y, mo - 1, d) - EPOCH) / DAY_MS);
  if (lenIdx < 0 || days < 0 || days > 0xffff || m.count < 1 || m.count > 255) return null;
  const org = Math.max(0, setup.people.findIndex((p) => p.id === m.organiserId));
  const out: number[] = [lenIdx | ((m.every - 1) << 2) | ((m.weekday - 1) << 3), m.count, days >> 8, days & 0xff, org, setup.people.length];
  const step = (x: number | null) => (x == null ? NONE : x % 15 === 0 ? x / 15 : -1);
  for (const p of setup.people) {
    const ci = cityIndex.get(`${p.city}|${p.country}|${p.tz}`);
    const t = [step(p.workStart), step(p.workEnd), step(p.notBefore), step(p.notAfter)];
    const name = enc.encode(p.name);
    if (ci == null || t.some((x) => x < 0) || name.length > 200) return null;
    out.push(ci >> 8, ci & 0xff, ...t, name.length, ...name);
  }
  out.push(checksum(out));
  return Uint8Array.from(out);
}

function decodeV2(code: string, read: (s: string) => Uint8Array): DecodeResult {
  let b: Uint8Array;
  try {
    b = read(code.slice(1));
  } catch {
    return { ok: false, error: DAMAGED };
  }
  const bytes = Array.from(b);
  if (bytes.length < 7 || checksum(bytes.slice(0, -1)) !== bytes[bytes.length - 1]) return { ok: false, error: DAMAGED };
  const [head, count, dHi, dLo, org, n] = bytes;
  const length = MEETING_LENGTHS[head & 3];
  const every = (((head >> 2) & 1) + 1) as 1 | 2;
  const weekday = ((head >> 3) & 7) + 1;
  if (weekday > 7 || count < 1 || count > 52) return { ok: false, error: DAMAGED };
  if (n < MIN_PEOPLE || n > MAX_PEOPLE) {
    return { ok: false, error: `A team needs ${MIN_PEOPLE} to ${MAX_PEOPLE} people; this link has ${n}. The sample team is shown instead.` };
  }
  const startDate = new Date(EPOCH + ((dHi << 8) | dLo) * DAY_MS).toISOString().slice(0, 10);
  const people: Person[] = [];
  let i = 6;
  const minute = (x: number) => (x === NONE ? null : x <= 96 ? x * 15 : -1);
  for (let k = 0; k < n; k++) {
    if (i + 7 > bytes.length - 1) return { ok: false, error: DAMAGED };
    const ci = (bytes[i] << 8) | bytes[i + 1];
    const [ws, we, nb, na] = [bytes[i + 2], bytes[i + 3], bytes[i + 4], bytes[i + 5]].map(minute);
    const nameLen = bytes[i + 6];
    i += 7;
    const city = CITIES[ci];
    if (!city || ws == null || we == null || ws < 0 || we < 0 || (nb ?? 0) < 0 || (na ?? 0) < 0 || i + nameLen > bytes.length - 1) {
      return { ok: false, error: DAMAGED };
    }
    let name: string;
    try {
      name = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bytes.slice(i, i + nameLen)));
    } catch {
      return { ok: false, error: DAMAGED };
    }
    i += nameLen;
    people.push({ id: `p${k}`, name: name.slice(0, 40), city: city.city, country: city.country, tz: city.tz, workStart: ws, workEnd: we, notBefore: nb, notAfter: na });
  }
  if (i !== bytes.length - 1 || org >= n) return { ok: false, error: DAMAGED };
  return { ok: true, setup: { people, meeting: { length, every, weekday, count, startDate, organiserId: people[org].id } } };
}

/** Codes: "3…" packed base62, "4…" JSON base62 (fallback); older "2…" packed base64url and "eyJ…" JSON base64url still open. */
export function encodeSetup(setup: Setup): string {
  const packed = packV2(setup);
  if (packed) return '3' + toBase62(packed);
  return '4' + toBase62(new TextEncoder().encode(wireJson(setup)));
}

export function decodeSetup(code: string): DecodeResult {
  if (code.startsWith('3')) return decodeV2(code, fromBase62);
  if (code.startsWith('2')) return decodeV2(code, fromBase64Url);
  if (code.startsWith('4')) return decodeV1Bytes(() => fromBase62(code.slice(1)));
  return decodeV1(code);
}
