import { DateTime } from 'luxon';
import { buildIcs } from './ics';
import { localSlot } from './format';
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
    // Google's one-click add needs the plain https address: with a webcal:// address it silently does nothing.
    google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(feed)}`,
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

export type EventLink = { index: number; startUtc: string; google: string; outlook: string };

/** Pre-filled "new event" links, one per meeting: they work even where calendar subscriptions don't. */
export function eventLinks(setup: Setup, plan: import('./types').Plan): EventLink[] {
  const total = plan.occurrences.length;
  return plan.occurrences
    .filter((o) => !o.impossible)
    .map((o) => {
      const start = DateTime.fromISO(o.startUtc, { zone: 'utc' });
      const end = DateTime.fromISO(o.endUtc, { zone: 'utc' });
      const title = `Team meeting (${o.index + 1} of ${total})`;
      const who = setup.people.map((p, i) => `${p.name} (${p.city}): ${localSlot(o.startUtc, p, o.pains[i], o.date).label}`);
      const details = ['Rotating time from Fair Hour, so everyone shares the unsociable hours.', '', ...who].join('\n');
      const g = new URL('https://calendar.google.com/calendar/render');
      g.searchParams.set('action', 'TEMPLATE');
      g.searchParams.set('text', title);
      g.searchParams.set('dates', `${start.toFormat("yyyyMMdd'T'HHmmss'Z'")}/${end.toFormat("yyyyMMdd'T'HHmmss'Z'")}`);
      g.searchParams.set('details', details);
      const ol = new URL('https://outlook.live.com/calendar/0/deeplink/compose');
      ol.searchParams.set('path', '/calendar/action/compose');
      ol.searchParams.set('rru', 'addevent');
      ol.searchParams.set('subject', title);
      ol.searchParams.set('startdt', start.toISO({ suppressMilliseconds: true })!);
      ol.searchParams.set('enddt', end.toISO({ suppressMilliseconds: true })!);
      ol.searchParams.set('body', details);
      return { index: o.index, startUtc: o.startUtc, google: g.toString(), outlook: ol.toString() };
    });
}
