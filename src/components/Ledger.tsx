import { shareColor } from '../lib/color';
import { formatTime12 } from '../lib/format';
import { names, pct, personStats } from '../lib/stats';
import { organiserOf } from '../lib/solver';
import type { Plan, Setup } from '../lib/types';
import { DateTime } from 'luxon';

type Props = {
  setup: Setup;
  before: Plan;
  after: Plan;
  fair: boolean;
  viewAs: string | null;
  onMakeFair: () => void;
  onMode: (fair: boolean) => void;
};

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function fixedLabel(setup: Setup, before: Plan): string {
  if (before.fixedStart == null) return '';
  const org = organiserOf(setup);
  const t = formatTime12(DateTime.fromObject({ hour: Math.floor(before.fixedStart / 60), minute: before.fixedStart % 60 }));
  const day = WEEKDAYS[setup.meeting.weekday - 1];
  return `every ${setup.meeting.every === 2 ? 'other ' : ''}${day} at ${t} ${org.city} time`;
}

function range(shares: number[]): string {
  const lo = Math.round(Math.min(...shares));
  const hi = Math.round(Math.max(...shares));
  return lo === hi ? `${lo}%` : `${lo}\u2013${hi}%`;
}

function counts(s: { unsociable: number; sleeping: number; planned: number }): string {
  if (!s.planned) return 'no meetings planned';
  if (!s.unsociable) return `all ${s.planned} inside working hours`;
  const parts = [`${s.unsociable} of ${s.planned} outside working hours`];
  if (s.sleeping) parts.push(`${s.sleeping} in sleeping hours`);
  return parts.join(' · ');
}

export function Ledger({ setup, before, after, fair, viewAs, onMakeFair, onMode }: Props) {
  const plan = fair ? after : before;
  const n = setup.people.length;
  const fairShare = 100 / n;
  const nobody = plan.totals.every((t) => t === 0);
  // One scale for both states, so the bars move in the same coordinates when they level out.
  const scale = Math.max(fairShare * 1.5, ...before.shares, ...after.shares, 1);
  const me = viewAs ? setup.people.findIndex((p) => p.id === viewAs) : -1;

  let headline: string;
  let sub: string;
  if (after.impossible) {
    headline = 'The hard limits leave no time that works for everyone.';
    sub = after.message ?? '';
  } else if (plan.impossible) {
    headline = 'No single time every week fits everyone\u2019s hard limits.';
    sub = 'Rotating can still find a time for each meeting. Press \u201cMake it fair\u201d.';
  } else if (nobody) {
    headline = 'Everyone is inside working hours. Nothing to share out.';
    sub = 'This team overlaps well, so every meeting lands in everyone\u2019s working day.';
  } else if (me >= 0) {
    const p = setup.people[me];
    const b = personStats(before, me);
    const a = personStats(after, me);
    headline = fair
      ? `${p.name}, you now carry ${pct(after.shares[me])} of the bad hours. A fair share is ${pct(fairShare)}.`
      : b.unsociable
        ? `${p.name}, at the same time every week you'd take ${b.unsociable} of ${b.planned} meetings outside your day.`
        : `${p.name}, the same time every week suits you. Others take the bad hours.`;
    sub = fair
      ? `Rotating: ${counts(a)}. Same time every week: ${counts(b)}.`
      : `That is ${pct(before.shares[me])} of the team\u2019s bad hours, where a fair share is ${pct(fairShare)}.`;
  } else if (!fair) {
    const heavy = setup.people.filter((_, i) => before.shares[i] > fairShare + 0.01);
    const heavyShare = heavy.reduce((a, _, k) => a + before.shares[setup.people.indexOf(heavy[k])], 0);
    const who = names(heavy.map((p) => p.name));
    headline =
      heavyShare > 99.5
        ? `Same time every week: ${who} take${heavy.length === 1 ? 's' : ''} all the bad hours.`
        : `Same time every week: ${who} take${heavy.length === 1 ? 's' : ''} ${pct(heavyShare)} of the bad hours.`;
    sub = `Even the best fixed time, ${fixedLabel(setup, before)}, puts the early and late calls on the same people every week.`;
  } else {
    headline =
      after.spread <= 15
        ? 'Rotating the time: everyone takes a turn.'
        : 'Rotating the time: the bad hours are shared as evenly as the time zones allow.';
    sub = `Each person now carries ${range(after.shares)} of the bad hours, against ${range(before.shares)} with the same time every week. An equal share is ${pct(fairShare)}.`;
  }

  const rows = setup.people.map((p, i) => ({ p, i })).filter(({ i }) => me < 0 || i === me);

  return (
    <section aria-labelledby="ledger-title">
      <div className="card ledger">
        <div className="ledger-head">
          <div>
            <div className="stepper" role="group" aria-label="Compare schedules">
              <button type="button" aria-pressed={!fair} onClick={() => onMode(false)}>1 · Same time<span className="wide"> every week</span></button>
              <span className="arrow" aria-hidden="true">→</span>
              <button type="button" aria-pressed={fair} onClick={onMakeFair} disabled={after.impossible}>2 · <span className="wide">Fair Hour&rsquo;s rotation</span><span className="narrow">Rotating</span></button>
            </div>
            <h2 id="ledger-title" aria-live="polite">{headline}</h2>
            <p className="sub">{sub}</p>
          </div>
          {!plan.impossible && !nobody && me < 0 && (
            <div className="gap-stat">
              <div className="num range">{range(plan.shares)}</div>
              <div className="lbl">lowest to highest share</div>
              {fair && <div className="was">same time every week: {range(before.shares)}</div>}
            </div>
          )}
        </div>

        {!plan.impossible && (
        <>
        <p className="bars-title" id="bars-title">Each person&rsquo;s share of the bad hours (meetings outside their working day)</p>
        <ul className="bars" aria-labelledby="bars-title">
          {rows.map(({ p, i }) => {
            const share = plan.shares[i];
            const st = personStats(plan, i);
            return (
              <li key={p.id} className={`bar-row${i === me ? ' me' : ''}`}>
                <div className="who">
                  <strong>{p.name}</strong>
                  <span>{p.city}</span>
                </div>
                <div className="track" aria-hidden="true">
                  <div className="fill" style={{ width: `${(share / scale) * 100}%`, backgroundColor: shareColor(share, fairShare) }} />
                  <div className="fair-line" style={{ left: `${(fairShare / scale) * 100}%` }} />
                </div>
                <div className="pct">
                  {pct(share)}
                  <span className="sr-only"> of the bad hours for {p.name}. {counts(st)}.</span>
                </div>
                <div className="bar-note" aria-hidden="true">{counts(st)}</div>
              </li>
            );
          })}
        </ul>
        <div className="legend" aria-hidden="true">
          <span><i className="dash" />an equal share ({pct(fairShare)})</span>
          <span><i className="grad" />fine → more than an equal share</span>
          <span>A meeting in sleeping hours (11 PM–6 AM) counts 3×, an early or evening one 1×</span>
        </div>
        </>
        )}

        <div className="cta">
          {!fair ? (
            <>
              <button type="button" className="btn hero" onClick={onMakeFair} disabled={after.impossible}>
                Make it fair
              </button>
              <p>{after.impossible ? 'Fix the hard limits below first.' : `See what happens when the time moves across the next ${setup.meeting.count} meetings.`}</p>
            </>
          ) : (
            <>
              <button type="button" className="btn" onClick={() => onMode(false)}>
                Back to the same time every week
              </button>
              <p>Shares per person: {range(before.shares)} → {range(after.shares)}.</p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
