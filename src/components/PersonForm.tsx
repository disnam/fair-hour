import { useEffect, useId, useRef, useState } from 'react';
import { CityCombo } from './CityCombo';
import { CITIES, type City } from '../lib/cities';
import { formatClock, parseClock } from '../lib/format';
import { DEFAULT_WORK_END, DEFAULT_WORK_START, type Person } from '../lib/types';

type Props = {
  initial: Person | null;
  meetingLength: number;
  onSave: (p: Omit<Person, 'id'>) => void;
  onCancel: () => void;
};

type Errors = Partial<Record<'name' | 'city' | 'work' | 'limits', string>>;

function findCity(p: Person | null): City | null {
  if (!p) return null;
  return CITIES.find((c) => c.city === p.city && c.tz === p.tz) ?? { city: p.city, country: p.country, tz: p.tz, key: '' };
}

export function PersonForm({ initial, meetingLength, onSave, onCancel }: Props) {
  const id = useId();
  const [name, setName] = useState(initial?.name ?? '');
  const [city, setCity] = useState<City | null>(findCity(initial));
  const [ws, setWs] = useState(formatClock(initial?.workStart ?? DEFAULT_WORK_START));
  const [we, setWe] = useState(formatClock(initial?.workEnd ?? DEFAULT_WORK_END));
  const [nbOn, setNbOn] = useState(initial?.notBefore != null);
  const [nb, setNb] = useState(formatClock(initial?.notBefore ?? 7 * 60));
  const [naOn, setNaOn] = useState(initial?.notAfter != null);
  const [na, setNa] = useState(formatClock(initial?.notAfter ?? 22 * 60));
  const [errors, setErrors] = useState<Errors>({});
  const nameRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    nameRef.current?.focus();
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const err: Errors = {};
    const workStart = parseClock(ws);
    const workEnd = parseClock(we);
    const notBefore = nbOn ? parseClock(nb) : null;
    const notAfter = naOn ? parseClock(na) : null;
    if (!name.trim()) err.name = 'Add a name so the schedule can show who is who.';
    if (!city) err.city = 'Pick a city from the list. It sets the time zone.';
    if (workStart == null || workEnd == null) err.work = 'Enter working hours like 09:00 and 18:00.';
    else if (workStart === workEnd) err.work = 'Working hours need a start and an end that differ.';
    if ((nbOn && notBefore == null) || (naOn && notAfter == null)) err.limits = 'Enter limits like 07:00.';
    else if (notBefore != null && notAfter != null && notAfter - notBefore < meetingLength) {
      err.limits = `These limits leave less than the ${meetingLength} minutes the meeting needs.`;
    } else if (notBefore != null && notBefore + meetingLength > 1440) {
      err.limits = 'That "never before" time leaves no room for the meeting before midnight.';
    } else if (notAfter != null && notAfter < meetingLength) {
      err.limits = 'That "never after" time leaves no room for the meeting after midnight.';
    }
    setErrors(err);
    if (Object.keys(err).length) {
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    onSave({
      name: name.trim().slice(0, 40),
      city: city!.city,
      country: city!.country,
      tz: city!.tz,
      workStart: workStart!,
      workEnd: workEnd!,
      notBefore,
      notAfter,
    });
  };

  return (
    <form ref={formRef} className="pform" onSubmit={submit} noValidate aria-labelledby={`${id}-t`}>
      <h3 id={`${id}-t`}>{initial ? `Edit ${initial.name}` : 'Add a person'}</h3>
      <div className="field">
        <label htmlFor={`${id}-name`}>Name</label>
        <input
          ref={nameRef}
          id={`${id}-name`}
          className="input"
          value={name}
          maxLength={40}
          autoComplete="off"
          onChange={(e) => setName(e.target.value)}
          aria-invalid={!!errors.name || undefined}
          aria-describedby={errors.name ? `${id}-name-e` : undefined}
        />
        {errors.name && <span id={`${id}-name-e`} className="err">{errors.name}</span>}
      </div>
      <div className="field">
        <label htmlFor={`${id}-city`}>City</label>
        <CityCombo
          inputId={`${id}-city`}
          value={city}
          onChange={setCity}
          invalid={!!errors.city}
          describedBy={`${id}-city-h${errors.city ? ` ${id}-city-e` : ''}`}
        />
        <span id={`${id}-city-h`} className="help">Works offline from a list of 718 cities. The city sets the time zone.</span>
        {errors.city && <span id={`${id}-city-e`} className="err">{errors.city}</span>}
      </div>
      <fieldset className="field">
        <legend className="lbl">Usual working hours (their local time)</legend>
        <div className="row">
          <div className="field">
            <label htmlFor={`${id}-ws`}>From</label>
            <input id={`${id}-ws`} className="input" type="time" step={900} value={ws} onChange={(e) => setWs(e.target.value)} aria-invalid={!!errors.work || undefined} />
          </div>
          <div className="field">
            <label htmlFor={`${id}-we`}>To</label>
            <input id={`${id}-we`} className="input" type="time" step={900} value={we} onChange={(e) => setWe(e.target.value)} aria-invalid={!!errors.work || undefined} />
          </div>
        </div>
        {errors.work && <span className="err">{errors.work}</span>}
      </fieldset>
      <fieldset className="field">
        <legend className="lbl">Hard limits (optional)</legend>
        <span className="help">Fair Hour never breaks these, even if it makes a week impossible.</span>
        <div className="limit-row">
          <label className="check">
            <input type="checkbox" checked={nbOn} onChange={(e) => setNbOn(e.target.checked)} />
            Never before
          </label>
          <input
            className="input" type="time" step={900} value={nb} disabled={!nbOn}
            aria-label="Never before (local time)" onChange={(e) => setNb(e.target.value)}
            aria-invalid={(nbOn && !!errors.limits) || undefined}
          />
          <label className="check">
            <input type="checkbox" checked={naOn} onChange={(e) => setNaOn(e.target.checked)} />
            Never after
          </label>
          <input
            className="input" type="time" step={900} value={na} disabled={!naOn}
            aria-label="Never after (local time): the meeting must be over by then" onChange={(e) => setNa(e.target.value)}
            aria-invalid={(naOn && !!errors.limits) || undefined}
          />
        </div>
        {errors.limits && <span className="err">{errors.limits}</span>}
      </fieldset>
      <div className="form-actions">
        <button type="submit" className="btn primary">{initial ? 'Save changes' : 'Add to team'}</button>
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
