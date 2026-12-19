import { personStats } from '../lib/stats';
import { formatDateShort, localSlot } from '../lib/format';
import type { Plan, Setup } from '../lib/types';

type Props = {
  setup: Setup;
  before: Plan;
  after: Plan;
  isSample: boolean;
  onTryOwn: () => void;
  onSeeExample: () => void;
};

function range(shares: number[]): string {
  const lo = Math.round(Math.min(...shares));
  const hi = Math.round(Math.max(...shares));
  return lo === hi ? `${lo}%` : `${lo}\u2013${hi}%`;
}

/** Live proof from the team on screen: the person who gains most from rotating. */
function proof(setup: Setup, before: Plan, after: Plan) {
  if (after.impossible || before.impossible || before.totals.every((t) => t === 0)) return null;
  let best = 0;
  let gain = -Infinity;
  setup.people.forEach((_, i) => {
    const g = personStats(before, i).unsociable - personStats(after, i).unsociable;
    if (g > gain) { gain = g; best = i; }
  });
  if (gain <= 0) return null;
  return { person: setup.people[best], b: personStats(before, best), a: personStats(after, best) };
}

export function Intro({ setup, before, after, isSample, onTryOwn, onSeeExample }: Props) {
  const cities = setup.people.map((p) => p.city);
  const pr = proof(setup, before, after);
  const placed = after.occurrences.filter((o) => !o.impossible).length;
  const first = before.occurrences.find((o) => !o.impossible);
  const fixedHit = first ? setup.people.filter((_, i) => first.pains[i] > 0).map((p) => p.name) : [];

  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-grid">
        <div>
        <h2 id="hero-title">Rotate your team&rsquo;s meeting time so nobody always gets the late call.</h2>
        <p className="lead">
          Add your team&rsquo;s cities and one recurring meeting. Fair Hour builds a schedule where the time moves from week
          to week, so the 6&nbsp;AM starts and 10&nbsp;PM calls are shared out evenly. Then add it to Google Calendar, Outlook or Apple Calendar in one click.
          Free, no sign-up.
        </p>
        <div className="hero-cta">
          <button type="button" className="btn primary big" onClick={onTryOwn}>Plan my team&rsquo;s meeting</button>
          <button type="button" className="btn big" onClick={onSeeExample}>See a live example ↓</button>
        </div>
        </div>
        {!after.impossible && (
          <figure className="preview" aria-labelledby="preview-cap">
            <figcaption id="preview-cap">Who joins outside their working day, meeting by meeting</figcaption>
            <ol>
              {after.occurrences.filter((o) => !o.impossible).slice(0, 8).map((o) => {
                const hit = setup.people.map((p, i) => ({ p, i })).filter(({ i }) => o.pains[i] > 0);
                return (
                  <li key={o.index}>
                    <span className="d">{formatDateShort(o.date)}</span>
                    <span className="who-list">
                      {hit.length ? hit.map(({ p, i }) => (
                        <span key={p.id} className={`pill p${o.pains[i]}`}>
                          {p.name} {localSlot(o.startUtc, p, o.pains[i], o.date).time}
                        </span>
                      )) : <span className="pill p0">Everyone in working hours</span>}
                    </span>
                  </li>
                );
              })}
            </ol>
            {fixedHit.length > 0 && (
              <p className="preview-note">
                With one fixed time it would be {fixedHit.join(' and ')}, every single week.
              </p>
            )}
          </figure>
        )}
        </div>

        {pr && (
          <ul className="proof" aria-label="What changes in the example below">
            <li>
              <span className="big-num">{pr.b.unsociable} of {pr.b.planned} <span className="to">→</span> {pr.a.unsociable} of {pr.a.planned}</span>
              <span className="lbl">of {pr.person.name}&rsquo;s meetings fall outside their working day ({pr.person.city})</span>
            </li>
            <li>
              <span className="big-num">{range(before.shares)} <span className="to">→</span> {range(after.shares)}</span>
              <span className="lbl">share of the bad hours per person, lowest to highest</span>
            </li>
            <li>
              <span className="big-num">1 click</span>
              <span className="lbl">adds all {placed} meetings to Google Calendar, Outlook or Apple Calendar. No sign-in.</span>
            </li>
          </ul>
        )}
      </section>

      <section className="how" aria-labelledby="how-title">
        <h2 id="how-title">How it works</h2>
        <ol className="how-steps">
          <li>
            <span className="n">1</span>
            <h3>Add your team</h3>
            <p>A name and a city for each person, 2 to 12 people. Working hours default to 9 to 6. Add limits like &ldquo;never before 7&nbsp;AM&rdquo; if someone needs them.</p>
          </li>
          <li>
            <span className="n">2</span>
            <h3>Describe the meeting</h3>
            <p>Length, day of the week, weekly or every two weeks, and how many meetings to plan ahead.</p>
          </li>
          <li>
            <span className="n">3</span>
            <h3>Send the fair schedule</h3>
            <p>The time rotates so early and late calls take turns. Add every meeting to Google Calendar, Outlook or Apple Calendar in one click, and send your team the link.</p>
          </li>
        </ol>
      </section>

      <div className="example" id="example">
        <p>
          {isSample ? (
            <>
              <strong>Live example:</strong> a weekly 60-minute call for {setup.people.length} people in {cities.join(', ')}.
              Press the buttons to try it.
            </>
          ) : (
            <>
              <strong>Your team:</strong> {setup.people.length} people in {cities.slice(0, 6).join(', ')}
              {cities.length > 6 ? ` and ${cities.length - 6} more` : ''}.
            </>
          )}
        </p>
        <button type="button" className="btn small" onClick={onTryOwn}>
          {isSample ? 'Use my own team ↓' : 'Edit the team ↓'}
        </button>
      </div>
    </>
  );
}
