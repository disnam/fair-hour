import { useState } from 'react';
import { PersonForm } from './PersonForm';
import { formatClock } from '../lib/format';
import { MAX_PEOPLE, MIN_PEOPLE, newId, type Person, type Setup } from '../lib/types';

type Props = { setup: Setup; onChange: (s: Setup) => void; onReset: () => void };

export function TeamEditor({ setup, onChange, onReset }: Props) {
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const { people, meeting } = setup;
  const canAdd = people.length < MAX_PEOPLE;
  const canRemove = people.length > MIN_PEOPLE;

  const save = (id: string | null, data: Omit<Person, 'id'>) => {
    if (id) onChange({ ...setup, people: people.map((p) => (p.id === id ? { ...data, id } : p)) });
    else onChange({ ...setup, people: [...people, { ...data, id: newId() }] });
    setEditing(null);
  };

  const remove = (id: string) => {
    const rest = people.filter((p) => p.id !== id);
    const organiserId = meeting.organiserId === id ? rest[0].id : meeting.organiserId;
    onChange({ people: rest, meeting: { ...meeting, organiserId } });
  };

  return (
    <div className="card panel">
      <h2 id="team-title">The team</h2>
      <p className="hint">{people.length} of up to {MAX_PEOPLE} people. Times are each person&rsquo;s own local time.</p>
      <ul className="people" aria-labelledby="team-title">
        {people.map((p) =>
          editing === p.id ? (
            <li key={p.id}>
              <PersonForm initial={p} meetingLength={meeting.length} onSave={(d) => save(p.id, d)} onCancel={() => setEditing(null)} />
            </li>
          ) : (
            <li key={p.id} className="person">
              <div>
                <div className="nm">
                  {p.name}
                  {p.id === meeting.organiserId && <span className="badge">organiser</span>}
                </div>
                <div className="meta">
                  {p.city}{p.country ? `, ${p.country}` : ''} · works {formatClock(p.workStart)}–{formatClock(p.workEnd)}
                  {p.notBefore != null && <span className="badge limit">never before {formatClock(p.notBefore)}</span>}
                  {p.notAfter != null && <span className="badge limit">never after {formatClock(p.notAfter)}</span>}
                </div>
              </div>
              <div className="row-actions">
                <button type="button" className="btn small" onClick={() => setEditing(p.id)} aria-label={`Edit ${p.name}`}>Edit</button>
                <button
                  type="button"
                  className="btn small danger"
                  onClick={() => remove(p.id)}
                  disabled={!canRemove}
                  aria-label={`Remove ${p.name}`}
                  title={canRemove ? undefined : `A meeting needs at least ${MIN_PEOPLE} people`}
                >
                  Remove
                </button>
              </div>
            </li>
          ),
        )}
      </ul>
      {!canRemove && <p className="hint">A meeting needs at least {MIN_PEOPLE} people, so add someone before removing.</p>}
      {editing === 'new' ? (
        <PersonForm initial={null} meetingLength={meeting.length} onSave={(d) => save(null, d)} onCancel={() => setEditing(null)} />
      ) : (
        <div className="form-actions">
          <button type="button" className="btn primary" onClick={() => setEditing('new')} disabled={!canAdd}>
            + Add a person
          </button>
          <button type="button" className="btn" onClick={onReset}>Start over with the sample team</button>
        </div>
      )}
      {!canAdd && editing !== 'new' && <p className="hint">That&rsquo;s the maximum of {MAX_PEOPLE}. Remove someone to add another.</p>}
    </div>
  );
}
