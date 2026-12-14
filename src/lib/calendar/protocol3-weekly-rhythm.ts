import { addDays, isoWeekday } from "./date-utils";
import type { FastPlan } from "./fast-plans";
import type { ISODate, IsoWeekday, WeeklyDayLabel } from "./types";

function mondayOf(date: ISODate): ISODate {
  return addDays(date, -(isoWeekday(date) - 1));
}

/** ISO weekdays (1-7) within `date`'s own Mon-Sun week carrying a *deep* fast — that week's
 *  deep-fast day(s), purely derived from actual plans rather than any stored pattern. Each week
 *  is independent: someone can plan just one deep-fast day some weeks and two in others, with
 *  no separate "rhythm" setting to keep in sync.
 *
 *  Support fasts are excluded, and have to be: they are planned *around* the deep fast, so
 *  counting one would move the nourish day onto it and leave the week with two deep fasts
 *  nobody asked for. See FastPlan.isDeepFast. */
export function deepFastingWeekdaysInWeek(date: ISODate, fastPlans: FastPlan[]): IsoWeekday[] {
  const monday = mondayOf(date);
  const plannedDates = new Set(fastPlans.filter((p) => p.isDeepFast).map((p) => p.plannedDate));
  const weekdays: IsoWeekday[] = [];
  for (let w = 1; w <= 7; w++) {
    if (plannedDates.has(addDays(monday, w - 1))) weekdays.push(w as IsoWeekday);
  }
  return weekdays;
}

/**
 * The prep day before each week's deep fast and the nourish day after it, as dates.
 *
 * Both belong to the fast rather than to the week it sits in: the day before a Monday deep fast
 * is the Sunday of the week before, and it is still that fast's prep day. Answering from the
 * dates themselves is what makes that work — the weekday-number arithmetic this replaced could
 * only wrap inside one week, so a Monday deep fast put its nourish day on the *same* week's
 * Sunday, six days early.
 *
 * One of each per week, not per fast, which is what the coach asked for: a week with two deep
 * fasts preps before the first and nourishes after the last, and the days between them stay
 * support days.
 */
function prepAndRestDates(fastPlans: FastPlan[]): { prep: Set<ISODate>; rest: Set<ISODate> } {
  const byWeek = new Map<ISODate, ISODate[]>();
  for (const plan of fastPlans) {
    if (!plan.isDeepFast) continue;
    const monday = mondayOf(plan.plannedDate);
    const dates = byWeek.get(monday);
    if (dates) dates.push(plan.plannedDate);
    else byWeek.set(monday, [plan.plannedDate]);
  }

  const prep = new Set<ISODate>();
  const rest = new Set<ISODate>();
  for (const dates of byWeek.values()) {
    const sorted = [...dates].sort();
    prep.add(addDays(sorted[0], -1));
    rest.add(addDays(sorted[sorted.length - 1], 1));
  }
  return { prep, rest };
}

/**
 * A day's label, derived purely from the actual deep-fast plans around it — no stored weekly
 * pattern to keep in sync.
 *
 * A week with no deep fast of its own is "unplanned" throughout, because nothing in it has been
 * decided; a day can still be the prep day for a deep fast in the *next* week, and that wins,
 * since it is the one thing about the day that has been decided.
 *
 * Where a day is both the nourish day after one deep fast and the prep day before another, the
 * nourish day wins. Breaking a fast gently is the more immediate instruction, and it is the
 * same precedence the prep/refeed nudge banner already uses.
 */
export function getWeeklyDayLabel(date: ISODate, fastPlans: FastPlan[]): WeeklyDayLabel {
  const deepFastDates = new Set(fastPlans.filter((p) => p.isDeepFast).map((p) => p.plannedDate));
  if (deepFastDates.has(date)) return "deep_fasting";

  const { prep, rest } = prepAndRestDates(fastPlans);
  if (rest.has(date)) return "rest";
  if (prep.has(date)) return "prep";

  return deepFastingWeekdaysInWeek(date, fastPlans).length === 0 ? "unplanned" : "fasting";
}

/** Saturday and Sunday. */
const WEEKEND: IsoWeekday[] = [6, 7];

/**
 * The three days a deep fast actually occupies: its prep day, the fast, and the nourish day
 * after it.
 *
 * Adding the prep day is what made this worth naming. One fast used to cost two days, and a
 * fast on Friday left the Saturday to recover in; now it costs three, and the same fast reaches
 * Thursday as well. A rhythm that quietly eats most of a weekend is one people drop.
 */
export function deepFastSpan(date: ISODate): ISODate[] {
  return [addDays(date, -1), date, addDays(date, 1)];
}

/** Whether a deep fast on this day would reach into a Saturday or Sunday. */
export function deepFastCoversWeekend(date: ISODate): boolean {
  return deepFastSpan(date).some((day) => WEEKEND.includes(isoWeekday(day)));
}

/**
 * The other days in this day's own week where a deep fast would leave the weekend alone.
 *
 * Always Tuesday, Wednesday and Thursday, since a three-day span clears Saturday and Sunday
 * only from the middle of the week — but derived rather than written out, because the span is
 * what decides it and the span has already changed once.
 *
 * Empty when `date` is already one of them: there is nothing to offer somebody whose weekend is
 * clear.
 */
export function weekendClearDeepFastDays(date: ISODate): ISODate[] {
  if (!deepFastCoversWeekend(date)) return [];
  const monday = mondayOf(date);
  const days: ISODate[] = [];
  for (let i = 0; i < 7; i++) {
    const day = addDays(monday, i);
    if (day !== date && !deepFastCoversWeekend(day)) days.push(day);
  }
  return days;
}
