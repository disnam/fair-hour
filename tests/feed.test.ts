import { describe, expect, it } from 'vitest';
import { DateTime } from 'luxon';
import { calendarLinks, feedPath, feedResponse } from '../src/lib/feed';
import { buildIcs } from '../src/lib/ics';
import { encodeSetup } from '../src/lib/share';
import { sampleSetup } from '../src/lib/sample';
import { solveRotation } from '../src/lib/solver';
import handler from '../netlify/functions/calendar';

const now = DateTime.fromISO('2027-01-01T12:00:00Z', { zone: 'utc' });
const s = sampleSetup('2027-01-04');
const code = encodeSetup(s);

describe('calendar feed for one-click subscribe', () => {
  it('serves the same events as the downloaded file', () => {
    const r = feedResponse(code, now);
    expect(r.status).toBe(200);
    expect(r.headers['Content-Type']).toMatch(/^text\/calendar/);
    expect(r.body).toBe(buildIcs(s, solveRotation(s), now));
  });

  it('answers a damaged link with a plain 400 message, not a broken calendar', () => {
    const r = feedResponse('nonsense', now);
    expect(r.status).toBe(400);
    expect(r.body).toMatch(/damaged/);
  });

  it('builds subscribe links for Google, Outlook and Apple that all point at the feed', () => {
    const origin = 'https://fair-hour.netlify.app';
    const l = calendarLinks(origin, s);
    const feed = `${origin}${feedPath(s)}`;
    expect(feedPath(s)).toBe(`/cal/${code}.ics`);
    expect(l.feed).toBe(feed);
    expect(l.apple).toBe(feed.replace(/^https:/, 'webcal:'));
    expect(new URL(l.google).searchParams.get('cid')).toBe(feed.replace(/^https:/, 'webcal:'));
    expect(new URL(l.outlook).searchParams.get('url')).toBe(feed);
    expect(new URL(l.office).searchParams.get('url')).toBe(feed);
  });

  it('the Netlify function reads the code from the path and returns the calendar', async () => {
    const res = await handler(new Request(`https://fair-hour.netlify.app/cal/${code}.ics`));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toMatch(/text\/calendar/);
    const body = await res.text();
    expect((body.match(/BEGIN:VEVENT/g) || []).length).toBe(8);
    const bad = await handler(new Request('https://fair-hour.netlify.app/cal/zzz.ics'));
    expect(bad.status).toBe(400);
  });
});
