import { daysBetween, eachDate } from "./date-utils";
import { getMostRecentNewMoon } from "./moon";
import { getMenstrualDayInfo, mergeIntoPhaseBlocks } from "./protocol1-menstrual";
import type { ISODate, PhaseBlock, PhaseDayInfo } from "./types";

/**
 * Fallback cycle length, used only when no real New Moon dates were supplied.
 *
 * A real lunation is 29 or 30 days and never exactly either for long; where the dates are known
 * the length is measured from them instead of assumed here.
 */
const MOON_CYCLE_FALLBACK_LENGTH = 30;

/**
 * Protocol 2 — Moon-sync track (irregular cycles / perimenopause). Same four-block structure
 * and colours as Protocol 1, but Day 1 is the New Moon rather than a logged period date.
 *
 * `newMoonDates` is the list of real New Moon dates covering the dates being asked about, from
 * getNewMoonDatesForRange — ascending, and reaching back far enough that every date asked about
 * has a New Moon at or before it. Pass it whenever it is available.
 *
 * Without it the track still works, on the old approximation: a year-2000 reference projected
 * forward on the average synodic month, with the month rounded to a whole 30 days. That is
 * accurate near the anchor and drifts roughly five days per year away from it, which is why the
 * list exists. The fallback is kept because the dates come from an ephemeris that only runs on
 * the server, and a client component rendering before they arrive should show a calendar that is
 * slightly wrong rather than no calendar at all.
 *
 * Note: the brief's "any body-signal flag → suggest switching to rest days" rule isn't
 * implemented here — it depends on a body-signal data model that doesn't exist yet in the
 * schema, so it's a behavioural/UI concern layered on top of this once that's designed.
 */
export function getMoonSyncDayInfo(date: ISODate, newMoonDates?: ISODate[]): PhaseDayInfo {
  const lunation = newMoonDates && lunationFor(date, newMoonDates);
  if (lunation) return getMenstrualDayInfo(date, lunation.startDate, lunation.length);
  return getMenstrualDayInfo(date, getMostRecentNewMoon(date), MOON_CYCLE_FALLBACK_LENGTH);
}

export function getMoonSyncPhaseBlocks(
  rangeStart: ISODate,
  rangeEnd: ISODate,
  newMoonDates?: ISODate[],
): PhaseBlock[] {
  return mergeIntoPhaseBlocks(
    eachDate(rangeStart, rangeEnd).map((date) => getMoonSyncDayInfo(date, newMoonDates)),
  );
}

/**
 * The lunation `date` falls in: which New Moon began it, and how many days it runs.
 *
 * Measuring the length from the next New Moon rather than assuming one is what keeps Day 1 on
 * the moon: the blocks are scaled to the cycle they are in, so a 29-day lunation is a 29-day
 * cycle and the day after it is Day 1 again. Null when the list has nothing at or before `date`,
 * which means it was not padded back far enough.
 */
function lunationFor(
  date: ISODate,
  newMoonDates: ISODate[],
): { startDate: ISODate; length: number } | null {
  let index = -1;
  for (let i = 0; i < newMoonDates.length; i++) {
    if (newMoonDates[i] > date) break;
    index = i;
  }
  if (index < 0) return null;

  const startDate = newMoonDates[index];
  const next = newMoonDates[index + 1];
  return {
    startDate,
    // A final lunation with no successor in the list has no measurable length — the fallback
    // only ever applies to the last few days of the range, not to the whole calendar.
    length: next ? daysBetween(startDate, next) : MOON_CYCLE_FALLBACK_LENGTH,
  };
}
