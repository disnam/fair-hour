import { DateTime } from 'luxon';
import { makePerson, type Setup } from './types';

/** The team a stranger sees on first load. */
export function sampleSetup(startDate?: string): Setup {
  const start = startDate ?? DateTime.now().plus({ days: 1 }).toISODate()!;
  const people = [
    makePerson({ id: 'maya', name: 'Maya', city: 'San Francisco', country: 'United States', tz: 'America/Los_Angeles' }),
    makePerson({ id: 'tom', name: 'Tom', city: 'London', country: 'United Kingdom', tz: 'Europe/London' }),
    makePerson({ id: 'ayesha', name: 'Ayesha', city: 'Karachi', country: 'Pakistan', tz: 'Asia/Karachi' }),
    makePerson({ id: 'liam', name: 'Liam', city: 'Sydney', country: 'Australia', tz: 'Australia/Sydney' }),
  ];
  return {
    people,
    meeting: { length: 60, every: 1, weekday: 2, count: 8, startDate: start, organiserId: 'maya' },
  };
}
