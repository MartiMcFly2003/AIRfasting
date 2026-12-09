import { daysBetween, eachDate } from "./date-utils";
import { getMostRecentNewMoon } from "./moon";
import {
  classifyCycleDay,
  getBlockBoundaries,
  getCycleDay,
  mergeIntoPhaseBlocks,
  REFERENCE_BOUNDARIES,
  REFERENCE_CYCLE_LENGTH,
  type BlockBoundaries,
} from "./protocol1-menstrual";
import type { ISODate, PhaseBlock, PhaseDayInfo } from "./types";

/**
 * Fallback cycle length, used only when no real New Moon dates were supplied.
 *
 * A real lunation is 29 or 30 days and never exactly either for long; where the dates are known
 * the length is measured from them instead of assumed here.
 */
const MOON_CYCLE_FALLBACK_LENGTH = 30;

/** Real moon dates covering the range being asked about, ascending. */
export interface MoonAnchors {
  /** New Moons — each one is a Day 1. Must reach back before the first date you need. */
  newMoons: ISODate[];
  /** Full Moons — each one ends the waxing half of its lunation. */
  fullMoons: ISODate[];
}

/**
 * Rise's share of the waxing half, and Radiate's share of the waning half.
 *
 * Derived from the 28-day reference rather than written down: there, the waxing half is days
 * 1-15 with Rise taking 1-10, and the waning half is days 16-28 with Radiate taking 16-19. Feed
 * a 28-day cycle with its Full Moon on day 15 into the boundaries below and you get exactly the
 * reference back, so the moon calendar is the same shape as the cycle calendar, stretched.
 */
const RISE_SHARE_OF_WAXING = REFERENCE_BOUNDARIES.inhaleEnd / REFERENCE_BOUNDARIES.bloomEnd;
const RADIATE_SHARE_OF_WANING =
  (REFERENCE_BOUNDARIES.radiateEnd - REFERENCE_BOUNDARIES.bloomEnd) /
  (REFERENCE_CYCLE_LENGTH - REFERENCE_BOUNDARIES.bloomEnd);

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(n, hi));

/** A lunation: the New Moon that began it, how long it runs, and where its Full Moon falls. */
interface Lunation {
  startDate: ISODate;
  length: number;
  /** 1-indexed cycle day of this lunation's Full Moon, or null when it isn't known. */
  fullMoonDay: number | null;
}

/**
 * Protocol 2 — Moon-sync track (irregular cycles / perimenopause). Same four blocks and colours
 * as Protocol 1, but Day 1 is the New Moon rather than a logged period date, and the turn
 * between the two halves is the Full Moon rather than a day number.
 *
 * `anchors` carries the real New and Full Moon dates covering the dates being asked about, from
 * getMoonAnchorsForRange. Pass it whenever it is available.
 *
 * Without it the track still works, on the old approximation: a year-2000 reference projected
 * forward on the average synodic month, with the month rounded to a whole 30 days. That is
 * accurate near the anchor and drifts roughly five days per year away from it, which is why the
 * dates exist. The fallback is kept because they come from an ephemeris that only runs on the
 * server, and a client component rendering before they arrive should show a calendar that is
 * slightly wrong rather than no calendar at all.
 *
 * Note: the brief's "any body-signal flag → suggest switching to rest days" rule isn't
 * implemented here — it depends on a body-signal data model that doesn't exist yet in the
 * schema, so it's a behavioural/UI concern layered on top of this once that's designed.
 */
export function getMoonSyncDayInfo(date: ISODate, anchors?: MoonAnchors): PhaseDayInfo {
  const lunation = anchors ? lunationFor(date, anchors) : null;
  const startDate = lunation ? lunation.startDate : getMostRecentNewMoon(date);
  const length = lunation ? lunation.length : MOON_CYCLE_FALLBACK_LENGTH;

  const cycleDay = getCycleDay(date, startDate, length);
  const { block, fastingPossible } = classifyCycleDay(cycleDay, boundariesFor(lunation, length));
  return { date, block, cycleDay, fastingPossible };
}

export function getMoonSyncPhaseBlocks(
  rangeStart: ISODate,
  rangeEnd: ISODate,
  anchors?: MoonAnchors,
): PhaseBlock[] {
  return mergeIntoPhaseBlocks(
    eachDate(rangeStart, rangeEnd).map((date) => getMoonSyncDayInfo(date, anchors)),
  );
}

/**
 * Where the four blocks fall in a lunation, anchored to its Full Moon.
 *
 * Scaling the 28-day boundaries by length/28 — what this used to do, and what Protocol 1 still
 * does — puts the waxing nourish block at days 11-16 of a real 29 or 30-day lunation rather than
 * 11-15. The day after the Full Moon then lands on a nourish day instead of a fast-friendly one,
 * which it did for 16 of 38 Full Moons over three years of real ephemeris data. That day is the
 * perimenopause fast, so it has to be fast-friendly every time, not most of the time.
 *
 * Anchoring fixes it by construction rather than by arithmetic that happens to come out right:
 * the Full Moon ends the waxing half, so the day after it is always the first day of Radiate.
 * Divya's own framing of the protocol — in towards the Full Moon, out towards the New — is the
 * reason this is the correct shape and not just a convenient one.
 */
function moonAnchoredBoundaries(length: number, fullMoonDay: number): BlockBoundaries {
  const waxing = fullMoonDay; // days 1..fullMoonDay
  const waning = length - fullMoonDay; // days fullMoonDay+1..length

  return {
    inhaleEnd: clamp(Math.round(waxing * RISE_SHARE_OF_WAXING), 1, waxing - 1),
    bloomEnd: fullMoonDay,
    radiateEnd:
      fullMoonDay + clamp(Math.round(waning * RADIATE_SHARE_OF_WANING), 1, waning - 1),
    exhaleEnd: length,
  };
}

/**
 * Anchored boundaries where the Full Moon is known and sits far enough inside the lunation to
 * leave every block a day; otherwise the proportional scaling, unchanged. A lunation missing its
 * Full Moon means the range wasn't padded far enough, which should colour the calendar slightly
 * wrong rather than not at all.
 */
function boundariesFor(lunation: Lunation | null, length: number): BlockBoundaries {
  const fullMoonDay = lunation?.fullMoonDay;
  const anchorable = fullMoonDay != null && fullMoonDay >= 2 && fullMoonDay <= length - 2;
  return anchorable ? moonAnchoredBoundaries(length, fullMoonDay) : getBlockBoundaries(length);
}

/**
 * The lunation `date` falls in: which New Moon began it, how long it runs, and which day of it
 * carries the Full Moon.
 *
 * Measuring the length from the next New Moon rather than assuming one is what keeps Day 1 on
 * the moon: a 29-day lunation is a 29-day cycle and the day after it is Day 1 again. Null when
 * the list has nothing at or before `date`, which means it was not padded back far enough.
 */
function lunationFor(date: ISODate, anchors: MoonAnchors): Lunation | null {
  const { newMoons, fullMoons } = anchors;

  let index = -1;
  for (let i = 0; i < newMoons.length; i++) {
    if (newMoons[i] > date) break;
    index = i;
  }
  if (index < 0) return null;

  const startDate = newMoons[index];
  const next = newMoons[index + 1];
  // The Full Moon belonging to this lunation is the one between its New Moon and the next.
  const fullMoon = fullMoons.find((d) => d > startDate && (next === undefined || d < next));

  return {
    startDate,
    // A final lunation with no successor in the list has no measurable length — the fallback
    // only ever applies to the last few days of the range, not to the whole calendar.
    length: next ? daysBetween(startDate, next) : MOON_CYCLE_FALLBACK_LENGTH,
    fullMoonDay: fullMoon ? daysBetween(startDate, fullMoon) + 1 : null,
  };
}
