type Props = { onTryOwn: () => void };

export function Why({ onTryOwn }: Props) {
  return (
    <section className="why" aria-labelledby="why-title">
      <h2 id="why-title">Why teams use Fair Hour</h2>
      <p className="why-lead">
        Most meeting planners find the one best time and stop there. That time usually suits the same people every week, and
        whoever is in the &ldquo;wrong&rdquo; time zone quietly takes every early start and late night. Fair Hour plans the
        next meetings together and moves the time so that cost is shared.
      </p>
      <ul className="why-grid">
        <li>
          <h3>Fair, and you can show it</h3>
          <p>A running record of who has joined early or late, so nobody has to keep score or ask for a turn off.</p>
        </li>
        <li>
          <h3>People&rsquo;s limits are kept</h3>
          <p>&ldquo;Never before 7&nbsp;AM&rdquo; for a parent on the school run is never broken. If no time works, it says whose limits clash.</p>
        </li>
        <li>
          <h3>Clock changes handled</h3>
          <p>Each meeting is worked out on its real date, so daylight saving changes in March and October don&rsquo;t throw the schedule off.</p>
        </li>
        <li>
          <h3>Straight into your calendar</h3>
          <p>One click adds the whole rotation to Google Calendar, Outlook or Apple Calendar. Your team adds it from the same link. No accounts.</p>
        </li>
      </ul>
      <div className="why-who">
        <p><strong>Made for</strong> remote team leads, agencies and freelancers with clients abroad, and any group that meets across continents.</p>
        <button type="button" className="btn primary" onClick={onTryOwn}>Plan my team&rsquo;s meeting</button>
      </div>
    </section>
  );
}
