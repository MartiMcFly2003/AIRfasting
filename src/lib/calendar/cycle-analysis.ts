import { daysBetween } from "./date-utils";
import type { ISODate } from "./types";

/** Consecutive gaps (in days) between logged period dates, oldest pair first. */
export function getCycleLengths(periodHistory: ISODate[]): number[] {
  const lengths: number[] = [];
  for (let i = 1; i < periodHistory.length; i++) {
    lengths.push(daysBetween(periodHistory[i - 1], periodHistory[i]));
  }
  return lengths;
}

export type RegularityStatus =
  | "regular"
  | "irregular"
  | "insufficient_data"
  | "mixed"
  /** Enough history to judge, but all of it too old to describe the present. */
  | "stale";

export interface RegularityResult {
  status: RegularityStatus;
  averageCycleLength: number | null;
}

const REGULAR_BAND_DAYS = 3;
const IRREGULAR_RANGE_DAYS = 10;

/**
 * How long after the most recent logged period the history stops describing the present.
 *
 * Three months, because every statement this function makes is about "the last 3 months". A
 * person whose last entry is older than that may have stopped logging, stopped menstruating,
 * or changed entirely — and the honest answer in all three cases is that we don't know, not a
 * confident verdict computed from the spring.
 */
const STALE_AFTER_DAYS = 95;

/**
 * Regularity of the last 3 cycles: regular if all within +/-3 days of their average, irregular
 * if the range exceeds 10 days.
 *
 * `today` is not optional, and the reason is a bug this function used to have. It judged only
 * the gaps between logged dates and never asked when they were, so three tidy cycles logged in
 * the spring still reported "regular for the last 3 months" in November — to somebody who had
 * logged nothing since. The app then offered to switch her to a period-based calendar in the
 * same session it had told her that her cycle was irregular.
 */
export function detectRegularity(
  cycleLengths: number[],
  periodHistory: ISODate[],
  today: ISODate,
): RegularityResult {
  const lastThree = cycleLengths.slice(-3);
  if (lastThree.length < 3) {
    return { status: "insufficient_data", averageCycleLength: null };
  }

  const mostRecent = [...periodHistory].sort().at(-1);
  if (!mostRecent || daysBetween(mostRecent, today) > STALE_AFTER_DAYS) {
    // The average is still returned: it is the best estimate of her cycle length if she
    // resumes, and the caller may want it even while refusing to call the cycle regular.
    const average = lastThree.reduce((sum, n) => sum + n, 0) / lastThree.length;
    return { status: "stale", averageCycleLength: Math.round(average) };
  }

  const average = lastThree.reduce((sum, n) => sum + n, 0) / lastThree.length;
  const averageCycleLength = Math.round(average);
  const withinBand = lastThree.every((n) => Math.abs(n - average) <= REGULAR_BAND_DAYS);
  if (withinBand) {
    return { status: "regular", averageCycleLength };
  }

  const range = Math.max(...lastThree) - Math.min(...lastThree);
  if (range > IRREGULAR_RANGE_DAYS) {
    return { status: "irregular", averageCycleLength };
  }

  return { status: "mixed", averageCycleLength };
}

const LATE_PERIOD_THRESHOLD_DAYS = 10;

/** True once `today` is more than 10 days past the forecasted next period (lastPeriodDate + cycleLength). */
export function detectLatePeriod(lastPeriodDate: ISODate, cycleLength: number, today: ISODate): boolean {
  return daysBetween(lastPeriodDate, today) - cycleLength > LATE_PERIOD_THRESHOLD_DAYS;
}

/** Average of the last `n` cycle gaps with a registered (non-zero) duration, or null when
 *  fewer than `n` such gaps exist yet. A zero-length gap isn't a real cycle — excluding it
 *  keeps it from both skewing the sum and occupying one of the `n` slots. */
export function getAverageOfLastNCycles(periodHistory: ISODate[], n = 3): number | null {
  const lengths = getCycleLengths(periodHistory).filter((len) => len > 0);
  if (lengths.length < n) return null;
  const lastN = lengths.slice(-n);
  return Math.round(lastN.reduce((sum, x) => sum + x, 0) / n);
}

/**
 * Twelve consecutive months without a period is the clinical marker for menopause.
 *
 * This app cannot observe that. It can only observe that nothing has been *logged* for twelve
 * months, which is a different fact with the same shape — somebody who stopped opening the app
 * looks identical to somebody whose cycle ended. So nothing downstream of this should tell a
 * person she is menopausal; it should tell her what the app can actually see and let her say
 * which it is.
 */
export const PROLONGED_ABSENCE_MONTHS = 12;

/** Whole months between the most recent logged period and today, or null if none logged. */
export function monthsSinceLastPeriod(periodHistory: ISODate[], today: ISODate): number | null {
  const mostRecent = [...periodHistory].sort().at(-1);
  if (!mostRecent) return null;
  // Whole months rather than days / 30: "eleven months" should not become twelve because of
  // which months they happened to be.
  const [ly, lm] = mostRecent.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  const ld = Number(mostRecent.split("-")[2]);
  let months = (ty - ly) * 12 + (tm - lm);
  if (td < ld) months -= 1;
  return Math.max(0, months);
}

/**
 * True once nothing has been logged for a year.
 *
 * Deliberately not called "isMenopausal". Explicitly recorded "no period this month" entries
 * make the absence far more credible than silence does, so they are counted separately and the
 * caller can say so.
 */
export function hasProlongedAbsence(periodHistory: ISODate[], today: ISODate): boolean {
  const months = monthsSinceLastPeriod(periodHistory, today);
  return months != null && months >= PROLONGED_ABSENCE_MONTHS;
}

/** How many of the trailing 12 months she explicitly marked as having had no period. */
export function confirmedNoPeriodMonths(noPeriodMonths: ISODate[], today: ISODate): number {
  const [ty, tm] = today.split("-").map(Number);
  return noPeriodMonths.filter((m) => {
    const [y, mo] = m.split("-").map(Number);
    const age = (ty - y) * 12 + (tm - mo);
    return age >= 0 && age < PROLONGED_ABSENCE_MONTHS;
  }).length;
}
