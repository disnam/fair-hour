import type { Person } from '../lib/types';

type Props = { people: Person[]; value: string | null; onChange: (id: string | null) => void };

export function ViewAs({ people, value, onChange }: Props) {
  return (
    <fieldset className="viewas">
      <legend>See it as</legend>
      <div className="chips">
        <label className="chip">
          <input type="radio" name="viewas" checked={value == null} onChange={() => onChange(null)} />
          <span>Everyone</span>
        </label>
        {people.map((p) => (
          <label key={p.id} className="chip">
            <input type="radio" name="viewas" checked={value === p.id} onChange={() => onChange(p.id)} />
            <span>{p.name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
