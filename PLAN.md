# Fair Hour — Plan

## The one job
A team across time zones and one recurring meeting go in. A rotating schedule comes out, where everyone takes an equal share of the unsociable hours. The **ledger** of who has absorbed the bad hours is the centre of the screen.

## Stack
- **Vite + React + TypeScript**, built to a static `dist/` folder. Netlify serves static files with no functions, so nothing can fail at runtime on the server side.
- **Luxon** for time zones. It uses the browser's built-in IANA time-zone data, so each occurrence is converted on its real date and daylight saving is handled per occurrence.
- **Vitest** for automated tests (same transform pipeline as Vite, no extra config).
- City list is generated once at build-authoring time from the `city-timezones` dataset (dev dependency only) and committed as `src/data/cities.json`, so the search works fully offline.
- No backend, no database, no login, no analytics, no AI.

## Screens (one page)
1. **Header**: name, one-line promise.
2. **Ledger (hero)**: one bar per person, width = their share of the total pain in %, a dashed "fair share" marker at 100/n %. Colour runs from a calm teal ("fine") to a warm coral ("pain"). Shows "before" (best fixed slot) on load.
3. **Make it fair** button: bars animate (≈600 ms) to the rotated result. A Before/After toggle stays available afterwards. Spread (highest share − lowest share) shown for both.
4. **Schedule**: one row per occurrence; each row shows the time in every person's local time with a human label ("11:30 PM, past bedtime"). On phones the rows become stacked cards.
5. **View as**: Everyone or one person. A person view shows only their local times and their own share.
6. **Team editor**: add / edit / remove people (2–12). Name, city (offline search of 500 cities), working hours, optional hard limits.
7. **Meeting editor**: length (30/45/60/90), weekly or every two weeks, weekday, number of occurrences (default 8), first week, organiser (whose calendar defines the day).
8. **Share & export**: copy link (whole setup in the URL hash), download `.ics` (one VEVENT per occurrence, UTC times).

## Data shapes
```ts
type Person = {
  id: string; name: string;
  city: string; country: string; tz: string;   // IANA zone
  workStart: number; workEnd: number;          // minutes after local midnight, default 540 / 1080
  notBefore: number | null;                    // hard limit: meeting may not start before (local minutes)
  notAfter: number | null;                     // hard limit: meeting must end by (local minutes)
};
type Meeting = {
  length: 30 | 45 | 60 | 90;
  every: 1 | 2;                                // weeks
  weekday: 1..7;                               // ISO, Monday = 1, in the organiser's zone
  count: number;                               // occurrences, default 8
  startDate: string;                           // ISO date; first occurrence is the first matching weekday on/after it
  organiserId: string;
};
type Occurrence = { index: number; date: string; startUtc: string; endUtc: string;
                    pains: number[]; impossible?: { reason: string } };
type Plan = { occurrences: Occurrence[]; totals: number[]; shares: number[]; spread: number };
```

## Logic
- Pain per person per slot by local time: 0 inside working hours, 1 outside working hours, 3 during sleeping hours 23:00–06:00. Worst band across the meeting minutes wins.
- Solver: for each occurrence in order, try each half-hour start (48) on that date in the organiser's zone. Drop any start that breaks a hard limit. Rank by (1) the highest running total after this slot (on a tie, the second highest, and so on: leximax), (2) total pain of the slot, (3) not giving the same person the worst slot twice in a row. On top of that, a slot that gives someone sleeping hours twice in a row is only used if nothing else is possible.
- If no start is possible, the occurrence is marked impossible, with a plain sentence naming the people whose limits clash.
- Before: the best single fixed start (organiser's local time), lowest total pain over all occurrences.

## Tests (written first)
1. Pain score at band edges (09:00, 18:00, 23:00, 06:00, inside/outside).
2. A meeting that crosses midnight for one person.
3. A week where clocks change in London but not Karachi.
4. Hard limits respected; impossible limits reported plainly.
5. Two people only.
6. Twelve people.
7. Share link round-trips to an identical schedule.
8. Calendar file has the right UTC start for each occurrence.
9. Sample team: spread after rotation is much smaller than before; no one gets sleeping hours twice in a row unless forced.

## Commit plan
1. Plan
2. Project scaffold (Vite, React, TS, Vitest, Netlify config, .env.example)
3. Failing tests for pain, solver, DST, limits, share, calendar
4. Time and pain module
5. Solver and fixed-slot baseline
6. Share link encoding
7. Calendar export
8. City dataset (500 cities)
9. Design tokens and base layout
10. Ledger with animated bars
11. Schedule table and phone cards
12. View as
13. Team editor with city search
14. Meeting editor
15. Share and download actions
16. Empty / error states, keyboard and contrast pass
17. README and final build check
