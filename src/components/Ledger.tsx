import { shareColor } from '../lib/color';
import { formatTime12 } from '../lib/format';
import { names, pct, personStats, pts } from '../lib/stats';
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
    headline = 'No single fixed time fits everyone\u2019s hard limits.';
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
        ? `${p.name}, with one fixed time you'd take ${b.unsociable} of ${b.planned} meetings outside your day.`
        : `${p.name}, a fixed time suits you. Others are taking the bad hours.`;
    sub = fair
      ? `Rotating: ${counts(a)}. With one fixed time: ${counts(b)}.`
      : `That is ${pct(before.shares[me])} of the team\u2019s bad hours, where a fair share is ${pct(fairShare)}.`;
  } else if (!fair) {
    const heavy = setup.people.filter((_, i) => before.shares[i] > fairShare + 0.01);
    const heavyShare = heavy.reduce((a, _, k) => a + before.shares[setup.people.indexOf(heavy[k])], 0);
    headline = `With one fixed time, ${names(heavy.map((p) => p.name))} carr${heavy.length === 1 ? 'ies' : 'y'} ${pct(heavyShare)} of the bad hours.`;
    sub = `The best single time (${fixedLabel(setup, before)}) keeps landing the late and early calls on the same people.`;
  } else {
    headline =
      after.spread <= 15
        ? 'Rotated, everyone carries close to a fair share.'
        : 'Rotated, the bad hours are spread as evenly as the time zones allow.';
    sub = 'The meeting time moves each week, so the late nights and early starts take turns.';
  }

  const rows = setup.people.map((p, i) => ({ p, i })).filter(({ i }) => me < 0 || i === me);

  return (
    <section aria-labelledby="ledger-title">
      <div className="card ledger">
        <div className="ledger-head">
          <div>
            <p className="eyebrow">{fair ? 'The ledger \u00b7 fair rotation' : 'The ledger \u00b7 one fixed time'}</p>
            <h2 id="ledger-title" aria-live="polite">{headline}</h2>
            <p className="sub">{sub}</p>
          </div>
          {!plan.impossible && !nobody && me < 0 && (
            <div className="gap-stat">
              <div className="num">{pts(plan.spread)}</div>
              <div className="lbl">gap between the most and least</div>
              {fair && <div className="was">one fixed time: {pts(before.spread)}</div>}
            </div>
          )}
        </div>

        {!plan.impossible && (
        <>
        <ul className="bars" aria-label="Share of the bad hours per person">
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
          <span><i className="dash" />fair share ({pct(fairShare)})</span>
          <span><i className="grad" />fine → more than their share</span>
          <span>Early or evening = 1 point · sleeping hours (11 PM–6 AM) = 3 points</span>
        </div>
        </>
        )}

        <div className="cta">
          {!fair ? (
            <>
              <button type="button" className="btn hero" onClick={onMakeFair} disabled={after.impossible}>
                Make it fair
              </button>
              <p>{after.impossible ? 'Fix the hard limits below first.' : `Rotate the time across ${setup.meeting.count} meetings.`}</p>
            </>
          ) : (
            <>
              <button type="button" className="btn" onClick={() => onMode(false)}>
                Compare with one fixed time
              </button>
              <p>Gap between the most and least: {pts(before.spread)} → {pts(after.spread)}.</p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
