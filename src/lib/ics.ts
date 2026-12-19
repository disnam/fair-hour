import { DateTime } from 'luxon';
import { encodeSetup } from './share';
import { localSlot } from './format';
import type { Plan, Setup } from './types';

const enc = new TextEncoder();

function escapeText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Fold a content line at 75 octets without splitting a UTF-8 character (RFC 5545 §3.1). */
export function foldLine(line: string): string[] {
  const out: string[] = [];
  let current = '';
  let size = 0;
  let limit = 75;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (size + n > limit) {
      out.push(current);
      current = ' ';
      size = 1;
      limit = 75;
    }
    current += ch;
    size += n;
  }
  out.push(current);
  return out;
}

const stamp = (d: DateTime) => d.toUTC().toFormat("yyyyMMdd'T'HHmmss'Z'");

function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

/** One VEVENT per occurrence, start and end in UTC, so every calendar app places it correctly. */
export function buildIcs(setup: Setup, plan: Plan, now: DateTime = DateTime.utc()): string {
  const id = hash(encodeSetup(setup));
  const real = plan.occurrences.filter((o) => !o.impossible);
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Fair Hour//Rotating meeting schedule//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Fair Hour rotation',
  ];
  for (const o of real) {
    const who = setup.people
      .map((p, i) => `${p.name} (${p.city}): ${localSlot(o.startUtc, p, o.pains[i], o.date).label}`)
      .join('\n');
    const description = `Rotating time from Fair Hour, so everyone shares the unsociable hours.\n\n${who}`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${id}-${o.index + 1}@fair-hour`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART:${stamp(DateTime.fromISO(o.startUtc))}`,
      `DTEND:${stamp(DateTime.fromISO(o.endUtc))}`,
      `SUMMARY:${escapeText(`Team meeting (${o.index + 1} of ${plan.occurrences.length})`)}`,
      `DESCRIPTION:${escapeText(description)}`,
      'SEQUENCE:0',
      'STATUS:CONFIRMED',
      'TRANSP:OPAQUE',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.flatMap(foldLine).join('\r\n') + '\r\n';
}
