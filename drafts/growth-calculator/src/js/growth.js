// Percentiles from the WHO Child Growth Standards, by the LMS method WHO describes.
import { WHO_TABLES } from './who-tables.js';

export const LAST_DAY = 1826; // the day of the fifth birthday

// L, M and S for one day of life
export function lmsFor(measure, sex, day) {
  const table = WHO_TABLES[measure][sex];
  const next = Math.max(
    1,
    table.findIndex(([known]) => known >= day)
  );
  const before = table[next - 1];
  const after = table[next];
  const part = (day - before[0]) / (after[0] - before[0]);
  return [1, 2, 3].map((i) => before[i] + (after[i] - before[i]) * part);
}

export function valueAt([l, m, s], z) {
  return Math.abs(l) < 1e-6 ? m * Math.exp(s * z) : m * (1 + l * s * z) ** (1 / l);
}

export function zScore([l, m, s], value) {
  return Math.abs(l) < 1e-6 ? Math.log(value / m) / s : ((value / m) ** l - 1) / (l * s);
}

// Share of children below this z-score, 0 to 100 (Abramowitz and Stegun, formula 26.2.17)
export function percentile(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const tail =
    (Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI)) *
    t *
    (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return 100 * (z > 0 ? 1 - tail : tail);
}
