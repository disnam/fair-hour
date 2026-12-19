import type { Plan } from './types';

export type PersonStats = { unsociable: number; sleeping: number; planned: number };

export function personStats(plan: Plan, index: number): PersonStats {
  let unsociable = 0;
  let sleeping = 0;
  let planned = 0;
  for (const o of plan.occurrences) {
    if (o.impossible) continue;
    planned += 1;
    if (o.pains[index] > 0) unsociable += 1;
    if (o.pains[index] === 3) sleeping += 1;
  }
  return { unsociable, sleeping, planned };
}

export function names(list: string[]): string {
  if (list.length <= 1) return list.join('');
  if (list.length > 3) return `${list.slice(0, 2).join(', ')} and ${list.length - 2} others`;
  return `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
}

export const pct = (x: number) => `${Math.round(x)}%`;
export const pts = (x: number) => `${Math.round(x)} pts`;
