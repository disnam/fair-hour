import { formatDateShort, localSlot, type LocalSlot } from '../lib/format';
import { organiserOf } from '../lib/solver';
import type { Occurrence, Person, Plan, Setup } from '../lib/types';

type Props = { setup: Setup; plan: Plan; fair: boolean; viewAs: string | null; onEditTeam: () => void; message: string | null };

function DayTag({ slot }: { slot: LocalSlot }) {
  if (slot.dayShift === 0) return null;
  return (
    <span className="day" title={slot.dateLabel}>
      {slot.weekday}
    </span>
  );
}

function Slot({ slot, worst, showDay = true }: { slot: LocalSlot; worst: boolean; showDay?: boolean }) {
  return (
    <div className={`slot p${slot.pain}${worst ? ' worst' : ''}`}>
      <div className="time">
        {slot.time}
        <span className="abbr">{slot.abbr}</span>
        {showDay && <DayTag slot={slot} />}
      </div>
      <div className="tag">{slot.label.split(', ').slice(1).join(', ')}</div>
    </div>
  );
}

function takingIt(o: Occurrence, people: Person[], except: number): string {
  const others = o.worst.filter((i) => i !== except && o.pains[i] > 0);
  if (!others.length) return o.pains[except] > 0 ? 'You take this one.' : 'Nobody has a bad hour.';
  const label = others.map((i) => people[i].name).join(', ');
  return `${label} ${others.length === 1 ? 'takes' : 'take'} this one.`;
}

export function Schedule({ setup, plan, fair, viewAs, onEditTeam, message }: Props) {
  const { people, meeting } = setup;
  const me = viewAs ? people.findIndex((p) => p.id === viewAs) : -1;
  const org = organiserOf(setup);
  const total = plan.occurrences.length;

  const title = fair ? 'The fair schedule: the time moves each week' : 'The schedule at the same time every week';
  const blurb = fair
    ? `Each row is one meeting, shown in every person\u2019s local time. Dates follow ${org.name}\u2019s calendar in ${org.city}.`
    : 'Each row is one meeting, shown in every person\u2019s local time. Press \u201cMake it fair\u201d above to rotate it.';

  const notices = (
    <>
      {message && (
        <div className="notice warn" role="alert">
          <p>{message}</p>
          <button type="button" className="btn small" onClick={onEditTeam}>Edit hard limits</button>
        </div>
      )}
      {fair && plan.occurrences.some((o) => o.forcedRepeat) && (
        <div className="notice soft">
          <p>
            Hard limits leave no other choice for the marked meetings, so someone has sleeping hours twice in a row there.
          </p>
        </div>
      )}
    </>
  );

  if (me >= 0) {
    const p = people[me];
    return (
      <section aria-labelledby="sched-title">
        <div className="section-head">
          <h2 id="sched-title">{p.name}&rsquo;s times</h2>
          <p>{fair ? 'Your local time for each meeting.' : 'Your local time if the meeting never moves.'}</p>
        </div>
        {notices}
        <ul className="card mine">
          {plan.occurrences.map((o) => {
            if (o.impossible) {
              return (
                <li key={o.index}>
                  <div className="date">{formatDateShort(o.date)}<small>Meeting {o.index + 1} of {total}</small></div>
                  <div className="impossible-cell">No time fits the hard limits</div>
                </li>
              );
            }
            const slot = localSlot(o.startUtc, p, o.pains[me], o.date);
            return (
              <li key={o.index}>
                <div className="date">{slot.dateLabel}<small>Meeting {o.index + 1} of {total}{o.forcedRepeat ? ' \u00b7 forced' : ''}</small></div>
                <Slot slot={slot} worst={false} showDay={false} />
                <div className="others">{takingIt(o, people, me)}</div>
              </li>
            );
          })}
        </ul>
      </section>
    );
  }

  return (
    <section aria-labelledby="sched-title">
      <div className="section-head">
        <h2 id="sched-title">{title}</h2>
        <p>{blurb}</p>
      </div>
      {notices}
      <div className="card table-scroll everyone">
        <table className="sched">
          <caption className="sr-only">
            {title}: {total} meetings of {meeting.length} minutes, with each person&rsquo;s local time.
          </caption>
          <thead>
            <tr>
              <th scope="col">Meeting</th>
              {people.map((p) => (
                <th key={p.id} scope="col">
                  {p.name}
                  <small>{p.city}</small>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {plan.occurrences.map((o) => (
              <tr key={o.index}>
                <th scope="row">
                  {formatDateShort(o.date)}
                  <small>{o.index + 1} of {total}{o.forcedRepeat ? ' \u00b7 forced' : ''}</small>
                </th>
                {o.impossible ? (
                  <td colSpan={people.length} className="impossible-cell">No start time fits everyone&rsquo;s hard limits on this date.</td>
                ) : (
                  people.map((p, i) => (
                    <td key={p.id}>
                      <Slot slot={localSlot(o.startUtc, p, o.pains[i], o.date)} worst={o.worst.includes(i)} />
                    </td>
                  ))
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="cards" aria-label={`${title}, one card per meeting`}>
        {plan.occurrences.map((o) => (
          <li key={o.index} className="card">
            <h3>
              {formatDateShort(o.date)}
              <small>{o.index + 1} of {total}</small>
            </h3>
            {o.impossible ? (
              <p className="impossible-cell">No start time fits everyone&rsquo;s hard limits on this date.</p>
            ) : (
              <ul>
                {people.map((p, i) => {
                  const slot = localSlot(o.startUtc, p, o.pains[i], o.date);
                  return (
                    <li key={p.id} className={`slot p${slot.pain}${o.worst.includes(i) ? ' worst' : ''}`}>
                      <div className="nm">{p.name}<small>{p.city}</small></div>
                      <div className="right">
                        <div className="time">{slot.time}<span className="abbr">{slot.abbr}</span><DayTag slot={slot} /></div>
                        <div className="tag">{slot.label.split(', ').slice(1).join(', ')}</div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
