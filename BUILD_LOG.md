# Build log

1. Wrote PLAN.md: stack, screens, data shapes, tests, commit plan.
2. Scaffolded Vite + React + TypeScript, Vitest, Luxon, netlify.toml, .env.example.
3. Wrote failing tests first: pain bands, midnight crossing, London DST vs Karachi, hard limits, 2 and 12 people, share link, calendar file, sample fairness.
4. Added types, pain bands (0 / 1 / 3, worst band wins, wrapping working hours), hard-limit check and the sample team; pain tests pass.
5. Built the solver (minimax running total, then total pain, then no repeat worst slot; sleeping twice in a row only when forced) and the best fixed slot baseline; plain messages for impossible limits.
6. Share link: compact versioned setup in the URL hash (base64url), validated on the way back with plain error messages.
7. Calendar export: one VEVENT per occurrence with UTC DTSTART/DTEND, folded lines, stable UIDs, no RRULE.
