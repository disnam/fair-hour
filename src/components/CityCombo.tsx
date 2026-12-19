import { useId, useMemo, useState } from 'react';
import { searchCities, type City } from '../lib/cities';

type Props = {
  value: City | null;
  onChange: (c: City | null) => void;
  invalid?: boolean;
  describedBy?: string;
  inputId: string;
};

export const cityText = (c: City) => `${c.city}, ${c.country}`;

/** Offline city search following the ARIA combobox pattern. */
export function CityCombo({ value, onChange, invalid, describedBy, inputId }: Props) {
  const [query, setQuery] = useState(value ? cityText(value) : '');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const results = useMemo(() => (value && query === cityText(value) ? [] : searchCities(query, 8)), [query, value]);
  const showList = open && query.trim().length > 0 && !(value && query === cityText(value));

  const choose = (c: City) => {
    onChange(c);
    setQuery(cityText(c));
    setOpen(false);
  };

  return (
    <div className="combo">
      <input
        id={inputId}
        className="input"
        type="text"
        role="combobox"
        autoComplete="off"
        spellCheck={false}
        placeholder="Start typing a city, e.g. Lagos"
        aria-autocomplete="list"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={showList && results[active] ? `${listId}-${active}` : undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
          if (value) onChange(null);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
            setActive((a) => Math.min(a + 1, Math.max(results.length - 1, 0)));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === 'Enter') {
            if (showList && results[active]) {
              e.preventDefault();
              choose(results[active]);
            }
          } else if (e.key === 'Escape') {
            setOpen(false);
          }
        }}
      />
      {showList && (
        <ul id={listId} role="listbox" aria-label="Matching cities">
          {results.length ? (
            results.map((c, i) => (
              <li
                key={`${c.city}-${c.country}-${c.tz}`}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(c)}
                onMouseEnter={() => setActive(i)}
              >
                <span>{c.city}, {c.country}</span>
                <small>{c.tz.replace(/_/g, ' ')}</small>
              </li>
            ))
          ) : (
            <li className="empty" role="option" aria-selected={false} aria-disabled="true">
              No city called &ldquo;{query.trim()}&rdquo; in the list. Try the nearest large city: it shares the time zone.
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
