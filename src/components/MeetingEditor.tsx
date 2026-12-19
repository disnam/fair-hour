import { useEffect, useId, useState } from 'react';
import { MEETING_LENGTHS, type Meeting, type MeetingLength, type Setup } from '../lib/types';

type Props = { setup: Setup; onChange: (s: Setup) => void };

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function MeetingEditor({ setup, onChange }: Props) {
  const id = useId();
  const { meeting, people } = setup;
  const [count, setCount] = useState(String(meeting.count));
  const [countErr, setCountErr] = useState<string | null>(null);
  useEffect(() => setCount(String(meeting.count)), [meeting.count]);

  const set = (patch: Partial<Meeting>) => onChange({ ...setup, meeting: { ...meeting, ...patch } });

  return (
    <div className="card panel">
      <h2>The meeting</h2>
      <p className="hint">One recurring meeting. Fair Hour plans each one on its real date.</p>
      <div style={{ display: 'grid', gap: 16 }}>
        <fieldset className="field">
          <legend className="lbl">Length</legend>
          <div className="chips">
            {MEETING_LENGTHS.map((l) => (
              <label key={l} className="chip">
                <input type="radio" name={`${id}-len`} checked={meeting.length === l} onChange={() => set({ length: l as MeetingLength })} />
                <span>{l} min</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="field">
          <legend className="lbl">How often</legend>
          <div className="chips">
            <label className="chip">
              <input type="radio" name={`${id}-every`} checked={meeting.every === 1} onChange={() => set({ every: 1 })} />
              <span>Weekly</span>
            </label>
            <label className="chip">
              <input type="radio" name={`${id}-every`} checked={meeting.every === 2} onChange={() => set({ every: 2 })} />
              <span>Every two weeks</span>
            </label>
          </div>
        </fieldset>
        <div className="row">
          <div className="field">
            <label htmlFor={`${id}-day`}>Day of the week</label>
            <select id={`${id}-day`} className="input" value={meeting.weekday} onChange={(e) => set({ weekday: Number(e.target.value) })}>
              {DAYS.map((d, i) => (
                <option key={d} value={i + 1}>{d}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor={`${id}-count`}>Meetings to plan</label>
            <input
              id={`${id}-count`}
              className="input"
              type="number"
              inputMode="numeric"
              min={1}
              max={52}
              value={count}
              aria-invalid={!!countErr || undefined}
              aria-describedby={countErr ? `${id}-count-e` : undefined}
              onChange={(e) => {
                setCount(e.target.value);
                const n = Number(e.target.value);
                if (Number.isInteger(n) && n >= 1 && n <= 52) {
                  setCountErr(null);
                  set({ count: n });
                } else {
                  setCountErr('Choose a whole number from 1 to 52.');
                }
              }}
            />
            {countErr && <span id={`${id}-count-e`} className="err">{countErr}</span>}
          </div>
        </div>
        <div className="row">
          <div className="field">
            <label htmlFor={`${id}-start`}>Starting from</label>
            <input
              id={`${id}-start`}
              className="input"
              type="date"
              value={meeting.startDate}
              onChange={(e) => e.target.value && set({ startDate: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor={`${id}-org`}>Day follows whose calendar</label>
            <select id={`${id}-org`} className="input" value={meeting.organiserId} onChange={(e) => set({ organiserId: e.target.value })}>
              {people.map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({p.city})</option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}
