# Fair Hour

A team spread across time zones and one recurring meeting go in. Out comes a rotating schedule in which everyone takes an equal share of the unsociable hours.

Existing planners find the one best slot. Fair Hour keeps a **ledger** of who has absorbed the bad hours and moves the slot each time to even it out.

## Using it

1. Open the app. The top of the page says what the tool does, how to use it in three steps, and shows live numbers from a sample team (Maya in San Francisco, Tom in London, Ayesha in Karachi, Liam in Sydney) and a weekly 60-minute meeting are already loaded. The ledger shows each person's share of the bad hours with the best single fixed time.
2. Press **Make it fair** (or step 2 in the "Same time every week → Fair Hour's rotation" switch). The bars level out and the schedule shows each meeting in every person's local time, with a plain label such as "11:30 PM, past bedtime".
3. Use **See it as** to see one person's times and their own share.
4. Edit the team (2 to 12 people) and the meeting below. City search works offline.
5. **Copy share link** puts the whole setup in the link. **Add to calendar** adds every meeting to Google Calendar, Outlook or Apple Calendar in one click with no sign-in, or downloads an `.ics` file with one separate event per meeting.

## How fairness is scored

- Pain per person, by their local time: 0 inside their working hours, 1 for early mornings and evenings, 3 for sleeping hours (23:00 to 06:00). A meeting that crosses bands counts as the worst one.
- For each meeting in date order, every half-hour start on that day (in the organiser's calendar) is tried. The chosen start keeps the highest running total as low as possible. If that ties, the second-highest total decides, and so on. Then lowest total pain, then not giving the same person the worst slot twice in a row.
- Nobody gets sleeping hours twice in a row unless their hard limits leave no other choice; those meetings are marked.
- Hard limits ("never before 07:00", "never after 22:00") are never broken. If they rule out every time, the app names the people whose limits clash.
- "Before" is the single fixed time with the lowest total pain.
- Every meeting is converted on its real date with the IANA time-zone rules, so daylight saving changes are handled per meeting.

Why the "second-highest total" step: with only "lowest highest total, then lowest total pain", a tie on the highest total always falls to the cheapest slot, and the schedule can get stuck repeating it. One of the tests covers a five-person team where that happens.

## Stack

Vite + React + TypeScript builds to plain static files that Netlify serves with nothing to configure; one tiny Netlify function turns a share link into a calendar feed.
Luxon handles time zones using the browser's built-in IANA data; Vitest runs the tests.

## Develop

```bash
npm install
```

```bash
npm run dev
```

```bash
npm test
```

```bash
npm run build
```

`npm run cities` rebuilds `src/data/cities.json` (718 cities across 361 time zones) from the `city-timezones` dataset.

## Deploy

Connect this repository to Netlify. `netlify.toml` sets the build command (`npm run build`), the publish folder (`dist`) and Node 22. It also deploys `netlify/functions/calendar.ts`, which serves `/cal/<share code>.ics` so calendar apps can subscribe in one click. No environment variables or keys are needed; `.env.example` explains where any future ones would go.

## Privacy

The schedule is worked out in the browser. The one function only turns a link into a calendar file and stores nothing. There are no accounts, no database and no tracking. The setup lives only in the page address and in links you choose to share.
