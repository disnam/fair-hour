import { DateTime } from 'luxon';
import { buildIcs } from './ics';
import { decodeSetup, encodeSetup } from './share';
import { solveRotation } from './solver';
import type { Setup } from './types';

/**
 * A calendar feed is just the share code served as an .ics file, so a calendar app can subscribe to the
 * whole rotation in one click with no sign-in. The same code always gives the same schedule.
 */
export function feedPath(setup: Setup): string {
  return `/cal/${encodeSetup(setup)}.ics`;
}

export type FeedResponse = { status: number; headers: Record<string, string>; body: string };

export function feedResponse(code: string, now: DateTime = DateTime.utc()): FeedResponse {
  const r = decodeSetup(code);
  if (!r.ok) {
    return {
      status: 400,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      body: 'This calendar link is damaged or incomplete. Open Fair Hour and use "Add to calendar" again.',
    };
  }
  return {
    status: 200,
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="fair-hour-schedule.ics"',
      // The schedule depends only on the link, so it can be cached.
      'Cache-Control': 'public, max-age=86400',
      'Access-Control-Allow-Origin': '*',
    },
    body: buildIcs(r.setup, solveRotation(r.setup), now),
  };
}

export type CalendarLinks = { feed: string; google: string; outlook: string; office: string; apple: string };

export function calendarLinks(origin: string, setup: Setup): CalendarLinks {
  const feed = `${origin.replace(/\/$/, '')}${feedPath(setup)}`;
  const webcal = feed.replace(/^https?:/, 'webcal:');
  const name = encodeURIComponent('Fair Hour rotation');
  return {
    feed,
    google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`,
    outlook: `https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(feed)}&name=${name}`,
    office: `https://outlook.office.com/calendar/0/addfromweb?url=${encodeURIComponent(feed)}&name=${name}`,
    apple: webcal,
  };
}

/** Pulls the share code out of /cal/<code>.ics, or ?code=<code> when reached through a rewrite. */
export function codeFromUrl(url: string): string {
  const u = new URL(url);
  const q = u.searchParams.get('code');
  if (q) return q.replace(/\.ics$/, '');
  const last = u.pathname.split('/').filter(Boolean).pop() ?? '';
  return last.replace(/\.ics$/, '');
}
