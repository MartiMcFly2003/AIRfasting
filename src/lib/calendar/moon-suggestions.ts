import { addDays, daysBetween, isoWeekday } from "./date-utils";
import type { ISODate, MoonHighlightType } from "./types";

/**
 * Which moon days are offered as fast days — "every rhythm breathes with the moon".
 *
 * The rule the coach set has a condition in it that matters more than the suggestion itself:
 * Ekadashi, the Full Moon and the New Moon are suggested *when they fall on fast-friendly days*.
 * The moon never argues with the body. On a nourish day a moon date is still drawn and still
 * explained, it simply is not proposed as a day to fast, and the existing guidance there (eat
 * light, avoid grains) is what stands.
 *
 * That condition is why this is a predicate over a day already classified by its protocol,
 * rather than anything that looks at the moon on its own.
 */
export function isSuggestedMoonFastDay(
  moonHighlight: MoonHighlightType | undefined,
  fastingPossible: boolean,
  /** A plan, a log, a refeed window, another fast running through — anything that already
   *  speaks for this day. There is nothing to suggest where the day is taken. */
  alreadySpokenFor: boolean,
): boolean {
  return !!moonHighlight && fastingPossible && !alreadySpokenFor;
}

/** How the moon days are named to the reader. */
export const MOON_SUGGESTION_NAMES: Record<MoonHighlightType, string> = {
  new_moon: "New Moon",
  full_moon: "Full Moon",
  ekadashi: "Ekadashi",
};

/**
 * Why this day is being offered, shown in the plan dialog.
 *
 * It carries the explanation that used to live behind the moon glyph's own tap. On a suggested
 * day that tap now plans the fast, so somebody who does not know what Ekadashi is would have
 * lost the one place that told them — and they meet the question precisely when they are
 * deciding whether to fast, which is a better moment for it than a dialog of its own.
 */
export const MOON_SUGGESTION_NOTES: Record<MoonHighlightType, string> = {
  new_moon:
    "New Moon — the lunar cycle beginning again, and traditionally a quiet, supportive day to fast. It falls on a fast-friendly day in your rhythm, so it is offered here.",
  full_moon:
    "Full Moon — the moon at its fullest, traditionally associated with culmination and release. It falls on a fast-friendly day in your rhythm, so it is offered here.",
  ekadashi:
    "Ekadashi — the 11th day of the lunar fortnight, observed with fasting in several traditions. It falls on a fast-friendly day in your rhythm, so it is offered here.",
};

/** The coach's own words, shown where the calendar explains itself. */
export const MOON_RHYTHM_BLURB =
  "Every AIR rhythm breathes with the moon. Your fast days are guided by Ekadashi, the full moon and the new moon. Your nourish days follow your body.";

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
