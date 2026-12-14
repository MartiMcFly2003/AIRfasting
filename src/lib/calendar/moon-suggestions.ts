import {
  addDays,
  addMonths,
  daysBetween,
  daysInMonth,
  isoWeekday,
  toISODate,
  yearMonthOf,
} from "./date-utils";
import type { ISODate, MoonHighlightType } from "./types";

/** 0: the moon date is itself the fast day. 1: the day after it is. */
export type MoonSuggestionOffset = 0 | 1;

/**
 * Which moon days a calendar offers as fast days, and on which day the offer lands.
 *
 * The two banded calendars do not agree about this, and the coach set them apart deliberately.
 * On the period calendar nothing moves: a moon date falling on a fast-friendly day is itself
 * offered, as it always has been. On the moon calendar — the perimenopause rhythm — the fast is
 * the day *after* the Full Moon and the day *after* the New Moon, and Ekadashi is not a fast day
 * at all but a light-eating day, until the body has settled into the rhythm.
 *
 * Hence an offset per moon type rather than one for the whole calendar: Ekadashi, once it is
 * offered, is offered on the day itself while the two moons are offered on the day after. A type
 * absent from a rule is never offered as a fast day by it.
 */
export type MoonSuggestionRule = Partial<Record<MoonHighlightType, MoonSuggestionOffset>>;

/** The period calendar — "keep the rule as it is, so nothing shifts on the period calendar". */
export const PERIOD_CALENDAR_MOON_RULE: MoonSuggestionRule = {
  new_moon: 0,
  full_moon: 0,
  ekadashi: 0,
};

/**
 * The moon calendar.
 *
 * `ekadashiFastable` is the coach's three-month gate: for the first three months on this rhythm
 * Ekadashi is a light-eating day while the body regulates and settles, and only once it feels
 * safe may Ekadashi be fasted too — and then by choice, on the day itself rather than the day
 * after, which is why it cannot be expressed as one offset for the calendar.
 */
export function moonCalendarMoonRule(ekadashiFastable: boolean): MoonSuggestionRule {
  return {
    new_moon: 1,
    full_moon: 1,
    ...(ekadashiFastable ? { ekadashi: 0 as const } : {}),
  };
}

/** How long on the moon rhythm before Ekadashi may be fasted rather than eaten lightly — the
 *  coach’s three months of letting the body regulate and settle. */
export const MOON_SETTLING_MONTHS = 3;

/**
 * Whether somebody has been on the moon rhythm long enough for Ekadashi to be offered as a
 * fast day.
 *
 * An unknown start date answers no. The gate exists so a body new to this rhythm is not asked
 * for a third fast in the fortnight, and “we have no record of when she started” is not a
 * reason to assume she has had three months of it.
 */
export function hasSettledIntoMoonRhythm(
  startedOn: ISODate | null | undefined,
  today: ISODate,
): boolean {
  if (!startedOn) return false;
  const settlingMonth = addMonths(yearMonthOf(startedOn), MOON_SETTLING_MONTHS);
  // Clamped, so a rhythm begun on the 31st settles on the last day of the third month rather
  // than slipping past it into the fourth.
  const day = Math.min(Number(startedOn.slice(8, 10)), daysInMonth(settlingMonth));
  return today >= toISODate(settlingMonth, day);
}
/** A fast day the moon is offering, and the moon date it is being offered for. */
export interface MoonFastSuggestion {
  /** The moon date behind the offer — the day before `date`, where `offsetDays` is 1. */
  moonDate: ISODate;
  type: MoonHighlightType;
  offsetDays: MoonSuggestionOffset;
}

/**
 * Whether the moon offers `date` as a fast day, and for which moon date — "every rhythm
 * breathes with the moon".
 *
 * The rule the coach set has a condition in it that matters more than the suggestion itself:
 * a moon day is only ever offered *on a day the rhythm already allows fasting*. The moon never
 * argues with the body. On a nourish day a moon date is still drawn and still explained, it
 * simply is not proposed as a day to fast, and the existing guidance there (eat light, avoid
 * grains) is what stands.
 *
 * That condition is why this reads a day already classified by its protocol, rather than
 * looking at the moon on its own.
 */
export function moonFastSuggestionFor(
  date: ISODate,
  moonHighlights: Partial<Record<ISODate, MoonHighlightType>> | undefined,
  rule: MoonSuggestionRule,
  fastingPossible: boolean,
  /** A plan, a log, a refeed window, another fast running through — anything that already
   *  speaks for this day. There is nothing to suggest where the day is taken. */
  alreadySpokenFor: boolean,
): MoonFastSuggestion | null {
  if (!moonHighlights || !fastingPossible || alreadySpokenFor) return null;
  // Nearest first, so a day that is both a moon date and the day after one is offered for the
  // day it is rather than for the day before it.
  for (const offsetDays of [0, 1] as const) {
    const moonDate = addDays(date, -offsetDays);
    const type = moonHighlights[moonDate];
    if (type && rule[type] === offsetDays) return { moonDate, type, offsetDays };
  }
  return null;
}

const MOON_DATE_NAMES: Record<MoonHighlightType, string> = {
  new_moon: "New Moon",
  full_moon: "Full Moon",
  ekadashi: "Ekadashi",
};

/** How a suggested day is named where it has to be named in a few words — the screen reader's
 *  label for it, and the plan dialog's heading. */
export function moonSuggestionName(suggestion: MoonFastSuggestion): string {
  const name = MOON_DATE_NAMES[suggestion.type];
  return suggestion.offsetDays === 0 ? name : `The day after the ${name}`;
}

/**
 * Why this day is being offered, shown in the plan dialog.
 *
 * It carries the explanation that used to live behind the moon glyph's own tap. On a suggested
 * day that tap now plans the fast, so somebody who does not know what Ekadashi is would have
 * lost the one place that told them — and they meet the question precisely when they are
 * deciding whether to fast, which is a better moment for it than a dialog of its own.
 */
export function moonSuggestionNote(suggestion: MoonFastSuggestion): string {
  if (suggestion.offsetDays === 1) {
    const dayAfter = NOTES_DAY_AFTER[suggestion.type];
    if (dayAfter) return dayAfter;
  }
  return NOTES_ON_THE_DAY[suggestion.type];
}

const NOTES_ON_THE_DAY: Record<MoonHighlightType, string> = {
  new_moon:
    "New Moon — the lunar cycle beginning again, and traditionally a quiet, supportive day to fast. It falls on a fast-friendly day in your rhythm, so it is offered here.",
  full_moon:
    "Full Moon — the moon at its fullest, traditionally associated with culmination and release. It falls on a fast-friendly day in your rhythm, so it is offered here.",
  ekadashi:
    "Ekadashi — the 11th day of the lunar fortnight, observed with fasting in several traditions. It falls on a fast-friendly day in your rhythm, so it is offered here.",
};

/**
 * The moon calendar's own offers, which land a day past the thing you can see in the sky — so
 * these explain the day rather than the moon.
 *
 * Ekadashi has no entry: no rule offers it a day late, and inventing a sentence for a case
 * nothing can reach is how copy starts disagreeing with behaviour. `moonSuggestionNote` falls
 * back to the on-the-day sentence rather than the type pretending this table is complete.
 */
const NOTES_DAY_AFTER: Partial<Record<MoonHighlightType, string>> = {
  new_moon:
    "The day after the New Moon — the cycle has begun again and your energy is coming back up with it, which makes this a supportive day to fast. It falls on a fast-friendly day in your rhythm, so it is offered here.",
  full_moon:
    "The day after the Full Moon — the moon has peaked and begun to wane, and this is the day your rhythm puts the deeper fast on. It falls on a fast-friendly day in your rhythm, so it is offered here.",
};

export interface NearbyMoonDate {
  date: ISODate;
  type: MoonHighlightType;
  /** Negative when the moon date is before `date`, positive after, 0 on the day itself. */
  offsetDays: number;
}

/**
 * The one day in `date`'s own week where the weekly deep fast is suggested, or null if `date`
 * is not that day.
 *
 * The weekly rhythm has a single deep fast to place and a whole week to place it in, so the
 * coach puts it on Ekadashi, the Full Moon or the New Moon, "or 1–2 days either side". Unlike
 * the banded calendars it does not need the moon to land on an already-usable day — it moves
 * the fast to meet the moon instead.
 *
 * One suggestion per week, which is the reason this walks the whole week rather than answering
 * per day: a moon date has five days within two of it, and five proposals is not a suggestion.
 * The day the moon actually falls on wins, then the nearest to it, ties to the earlier day.
 */
export function suggestedDeepFastDay(
  date: ISODate,
  moonHighlights: Partial<Record<ISODate, MoonHighlightType>>,
  withinDays = 2,
): NearbyMoonDate | null {
  const monday = addDays(date, -(isoWeekday(date) - 1));

  let best: { day: ISODate; moon: NearbyMoonDate } | null = null;
  for (let i = 0; i < 7; i++) {
    const day = addDays(monday, i);
    const moon = nearestMoonDate(day, moonHighlights, withinDays);
    if (!moon) continue;
    // Strictly closer, so a tie keeps the earlier day — the week has one deep fast to give and
    // the day the moon actually falls on wins it, then the day nearest to that.
    if (!best || Math.abs(moon.offsetDays) < Math.abs(best.moon.offsetDays)) {
      best = { day, moon };
    }
  }

  // Answers for the date asked about rather than for the week, so a cell can ask about itself.
  return best && best.day === date ? best.moon : null;
}

/** The moon date nearest to `date`, within `withinDays` either side, or null if there is none. */
export function nearestMoonDate(
  date: ISODate,
  moonHighlights: Partial<Record<ISODate, MoonHighlightType>>,
  withinDays = 2,
): NearbyMoonDate | null {
  let best: NearbyMoonDate | null = null;
  for (const [moonDate, type] of Object.entries(moonHighlights)) {
    if (!type) continue;
    const offsetDays = daysBetween(date, moonDate as ISODate);
    if (Math.abs(offsetDays) > withinDays) continue;
    if (!best || Math.abs(offsetDays) < Math.abs(best.offsetDays)) {
      best = { date: moonDate as ISODate, type, offsetDays };
    }
  }
  return best;
}
