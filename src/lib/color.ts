/** Calm teal for "fine", warm coral for "pain", blended by how far a share sits above the fair share. */
const FINE = [47, 138, 124];
const MID = [214, 160, 72];
const PAIN = [224, 104, 75];

const mix = (a: number[], b: number[], t: number) => a.map((x, i) => Math.round(x + (b[i] - x) * t));

export function shareColor(share: number, fair: number): string {
  if (share <= 0 || fair <= 0) return `rgb(${FINE.join(',')})`;
  const t = Math.min(1, Math.max(0, (share / fair - 0.4) / 1.4));
  const c = t < 0.5 ? mix(FINE, MID, t * 2) : mix(MID, PAIN, (t - 0.5) * 2);
  return `rgb(${c.join(',')})`;
}
