import type { Setup } from '../lib/types';

type Props = { setup: Setup; isSample: boolean; onTryOwn: () => void };

export function Intro({ setup, isSample, onTryOwn }: Props) {
  const cities = setup.people.map((p) => p.city);
  return (
    <section className="intro" aria-labelledby="intro-title">
      <h2 id="intro-title">Stop giving the same person the 11&nbsp;PM call.</h2>
      <p className="lead">
        When a team spans time zones, one fixed meeting time means the same people always join early or late.
        Fair Hour moves the time from week to week so everyone takes a turn.
      </p>
      <ol className="steps">
        <li><span className="n">1</span>Add your team and their cities</li>
        <li><span className="n">2</span>Pick the meeting: length, day, how often</li>
        <li><span className="n">3</span>Get a rotating schedule and a calendar file</li>
      </ol>
      <div className="example">
        <p>
          {isSample ? (
            <>
              <strong>Below is an example:</strong> a weekly 60-minute meeting for a team of {setup.people.length} in{' '}
              {cities.join(', ')}.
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
    </section>
  );
}
