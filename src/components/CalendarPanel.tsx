import { useMemo } from 'react';
import { DateTime } from 'luxon';
import { calendarLinks, eventLinks } from '../lib/feed';
import { formatTime12, shortZone } from '../lib/format';
import { buildIcs } from '../lib/ics';
import type { Plan, Setup } from '../lib/types';

type Props = { setup: Setup; after: Plan; onAdded: (message: string) => void };

export function downloadIcs(setup: Setup, after: Plan) {
  const blob = new Blob([buildIcs(setup, after)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'fair-hour-schedule.ics';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function CalendarPanel({ setup, after, onAdded }: Props) {
  const links = useMemo(() => calendarLinks(window.location.origin, setup), [setup]);
  const events = useMemo(() => eventLinks(setup, after), [setup, after]);
  const placed = after.occurrences.filter((o) => !o.impossible).length;
  const local = /^(localhost|127\.|\[::1\])/.test(window.location.hostname);
  const opened = (app: string) => onAdded(`${app} opened in a new tab. Confirm there to add all ${placed} meetings.`);

  return (
    <section id="add-to-calendar" className="card panel calpanel" aria-labelledby="cal-title" tabIndex={-1}>
      <h2 id="cal-title">Put the fair schedule in your calendar</h2>
      <p className="hint">
        One click adds all {placed} meetings of the rotation, each at its own time. No sign-in and nothing stored: the link
        itself holds the schedule. Send your team the share link so they can add it too.
      </p>
      {placed === 0 ? (
        <p className="notice warn">No meeting can be placed yet. Loosen the hard limits below, then come back here.</p>
      ) : (
        <>
          <div className="cal-buttons">
            <a
              className="btn cal"
              href={links.google}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                navigator.clipboard?.writeText(links.feed).then(
                  () => onAdded('Calendar link copied. In Google, paste it into "URL of calendar" and press Add calendar.'),
                  () => onAdded('Google opened. Copy the calendar link from "Nothing happened? Add it by hand" below and paste it there.'),
                );
              }}
            >
              <span className="dot g" aria-hidden="true" />Add to Google Calendar
            </a>
            <a className="btn cal" href={links.outlook} target="_blank" rel="noopener noreferrer" onClick={() => opened('Outlook')}>
              <span className="dot o" aria-hidden="true" />Add to Outlook.com
            </a>
            <a className="btn cal" href={links.office} target="_blank" rel="noopener noreferrer" onClick={() => opened('Outlook')}>
              <span className="dot o" aria-hidden="true" />Add to Outlook for work
            </a>
            <a className="btn cal" href={links.apple} onClick={() => onAdded('Apple Calendar should open and ask to subscribe.')}>
              <span className="dot a" aria-hidden="true" />Add to Apple Calendar
            </a>
            <button
              type="button"
              className="btn cal"
              onClick={() => {
                downloadIcs(setup, after);
                onAdded(`Calendar file saved with ${placed} separate meetings. Open it to add them to any calendar.`);
              }}
            >
              <span className="dot f" aria-hidden="true" />Download .ics file
            </button>
          </div>
          <p className="hint small">
            Google: the button copies the calendar link and opens Google&rsquo;s &ldquo;From URL&rdquo; page; paste it and press
            Add calendar. Outlook asks you to confirm. The meetings can take a few minutes to appear. Changed the team? Add it again: the new link carries the new schedule.
            {local && ' Subscribe links only work on the live site, not on this local preview.'}
          </p>
          <details className="cal-help">
            <summary>Or add the meetings one at a time (works on any device)</summary>
            <p className="hint small">Each link opens a new event with the date and time filled in. Press Save in your calendar.</p>
            <ul className="one-by-one">
              {events.map((e) => {
                const d = DateTime.fromISO(e.startUtc, { zone: 'utc' }).toLocal();
                return (
                  <li key={e.index}>
                    <span className="when">
                      <strong>{d.toFormat('ccc d LLL')}</strong> {formatTime12(d)} <span className="abbr">{shortZone(d)}</span>
                      <small> your time</small>
                    </span>
                    <a className="btn small" href={e.google} target="_blank" rel="noopener noreferrer" aria-label={`Add meeting ${e.index + 1} to Google Calendar`}>Google</a>
                    <a className="btn small" href={e.outlook} target="_blank" rel="noopener noreferrer" aria-label={`Add meeting ${e.index + 1} to Outlook`}>Outlook</a>
                  </li>
                );
              })}
            </ul>
          </details>
          <details className="cal-help">
            <summary>Nothing happened? Add it by hand</summary>
            <div className="field">
              <label htmlFor="feed-url">Calendar link</label>
              <div className="copybox">
                <input id="feed-url" className="input" readOnly value={links.feed} onFocus={(e) => e.target.select()} />
                <button
                  type="button"
                  className="btn small"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(links.feed);
                      onAdded('Calendar link copied.');
                    } catch {
                      (document.getElementById('feed-url') as HTMLInputElement | null)?.select();
                      onAdded('Press Ctrl+C or Cmd+C to copy the selected link.');
                    }
                  }}
                >
                  Copy
                </button>
              </div>
            </div>
            <ol>
              <li><strong>Google Calendar:</strong> on a computer, open Settings, then Add calendar, then From URL. Paste the link and press Add calendar.</li>
              <li><strong>Outlook:</strong> open Add calendar, then Subscribe from web. Paste the link and press Import.</li>
              <li><strong>Apple Calendar:</strong> choose File, then New Calendar Subscription, and paste the link.</li>
              <li><strong>Or import a copy:</strong> press Download .ics file above, then import it (Google: Settings, then Import and export).</li>
            </ol>
          </details>
        </>
      )}
    </section>
  );
}
