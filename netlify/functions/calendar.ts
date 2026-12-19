import { codeFromUrl, feedResponse } from '../../src/lib/feed';

/** Serves /cal/<share code>.ics as a subscribable calendar. No data is stored; the link is the schedule. */
export default async function handler(req: Request): Promise<Response> {
  const r = feedResponse(codeFromUrl(req.url));
  return new Response(r.body, { status: r.status, headers: r.headers });
}
