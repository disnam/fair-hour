import { useMemo } from 'react';
import { calendarLinks } from '../lib/feed';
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
            <a className="btn cal" href={links.google} target="_blank" rel="noopener noreferrer" onClick={() => opened('Google Calendar')}>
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
            Google and Outlook ask you to confirm, then add it as a subscribed calendar. The meetings can take a few minutes
            to appear. Changed the team? Add it again: the new link carries the new schedule.
            {local && ' Subscribe links only work on the live site, not on this local preview.'}
          </p>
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
