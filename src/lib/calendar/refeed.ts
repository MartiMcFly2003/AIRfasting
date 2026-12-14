import { eachDate, fromUtcMs, toUtcMs } from "./date-utils";
import type { FastLog, FastPlan, FastType } from "./fast-plans";
import type { ISODate } from "./types";

/**
 * Fasts at or above this length need a recovery/refeed period before another fast starts.
 * Anything shorter (an overnight fast, say) is assumed to already coincide with normal sleep
 * and clears on its own without a dedicated refeed window.
 *
 * Twenty-four hours, set by the coach. It was twenty, which meant a 20-, 22- or 23-hour fast
 * blocked the days after it; those lengths are now ordinary fasts you can follow with another.
 * The number is read everywhere rather than written out, including in the sentence the refeed
 * dialog shows, so the two cannot disagree about where the line is.
 */
export const REFEED_THRESHOLD_HOURS = 24;
/** Below this length, the refeed window is the same length as the fast itself. At or above it,
 *  the body needs proportionally longer to recover, so the window doubles. */
export const DOUBLE_REFEED_THRESHOLD_HOURS = 72;
/** Dry fasts at or above this length require the in-app health disclaimer before saving.
 *  The same 24 as REFEED_THRESHOLD_HOURS today, and deliberately a separate constant: one is
 *  about what the body needs afterward, the other about what somebody should be warned of
 *  beforehand, and either can move without the other. */
export const DRY_DISCLAIMER_THRESHOLD_HOURS = 24;

/**
 * The longest a single fast is treated as real.
 *
 * Nothing used to stop a fast from being any length at all. A timer left running is not a
 * fast — it is a forgotten tab — but the app believed it, and because a refeed window is the
 * fast's own length (doubled past 72 hours), one forgotten timer projected weeks of
 * "no fasting" across the calendar and blocked the very thing the app is for. A fast long
 * enough to be implausible should degrade into a wrong-but-bounded record rather than take
 * the calendar with it.
 *
 * PLACEHOLDER: seven days is an engineering ceiling, not a clinical one. The real maximum is
 * one of the numbers still owed by the coach; until it lands this exists to stop absurdity,
 * not to express a limit anyone has endorsed.
 */
export const MAX_PLAUSIBLE_FAST_HOURS = 168;

/**
 * The longest fast the planner will accept.
 *
 * The hours input already carried max={72} and had done for months; nothing enforced it,
 * because `max` on a number input constrains the spinner and not what you type, and the
 * validation beside it only asked for a number above zero. The attribute and the rule now
 * read from here so they cannot drift apart again.
 *
 * Distinct from MAX_PLAUSIBLE_FAST_HOURS above: this is what somebody may deliberately plan,
 * that is how far a *recorded* fast is believed before it is treated as a forgotten timer.
 */
export const MAX_PLANNABLE_FAST_HOURS = 72;

const MS_PER_HOUR = 3_600_000;

function parseStartTime(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function formatTime(ms: number): string {
  return new Date(ms).toISOString().slice(11, 16);
}

/** Absolute start/end instants for a fast with a known start time and duration. */
export function computeFastWindow(
  plannedDate: ISODate,
  startTime: string,
  hours: number,
): { startMs: number; endMs: number } {
  const startMs = toUtcMs(plannedDate) + parseStartTime(startTime) * 60_000;
  return { startMs, endMs: startMs + hours * MS_PER_HOUR };
}

/** For the PlanFastDialog "Ends: <date> at <time>" preview. */
export function computeFastEnd(
  plannedDate: ISODate,
  startTime: string,
  hours: number,
): { endDate: ISODate; endTime: string } {
  const { endMs } = computeFastWindow(plannedDate, startTime, hours);
  return { endDate: fromUtcMs(endMs), endTime: formatTime(endMs) };
}

interface FastWindow {
  startMs: number;
  endMs: number;
  fastType: FastType;
  /** Null for an ad-hoc live-tracked fast with no linked plan. */
  planId: string | null;
}

/** Priority for deriving a log's window: genuine start/end timestamps (live-tracked fasts)
 *  first, then the linked plan's start time + the log's actual duration (more accurate than
 *  the plan's target, since it reflects what really happened). Manually-logged fasts against a
 *  plan with no startTime have no anchor and are skipped. */
function logWindow(log: FastLog, plans: FastPlan[]): FastWindow | null {
  if (log.startedAt && log.endedAt) {
    return { startMs: Date.parse(log.startedAt), endMs: Date.parse(log.endedAt), fastType: log.fastType, planId: log.planId };
  }
  const plan = log.planId ? plans.find((p) => p.id === log.planId) : undefined;
  if (plan && plan.startTime) {
    const { startMs } = computeFastWindow(plan.plannedDate, plan.startTime, 0);
    return { startMs, endMs: startMs + log.actualMinutes * 60_000, fastType: log.fastType, planId: log.planId };
  }
  return null;
}

function planWindow(plan: FastPlan): FastWindow | null {
  if (!plan.startTime || plan.plannedHours === null) return null;
  const { startMs, endMs } = computeFastWindow(plan.plannedDate, plan.startTime, plan.plannedHours);
  return { startMs, endMs, fastType: plan.fastType, planId: plan.id };
}

/** Every plan/log with enough info to compute a real start/end instant — planned or actual,
 *  the shared basis for both computeFastOccupiedDays and computeRefeedDays below. */
function collectWindows(plans: FastPlan[], logs: FastLog[]): FastWindow[] {
  const windows: FastWindow[] = [];
  for (const plan of plans) {
    const window = planWindow(plan);
    if (window) windows.push(window);
  }
  for (const log of logs) {
    const window = logWindow(log, plans);
    if (window) windows.push(window);
  }
  return windows;
}

export interface FastOccupiedInfo {
  fastType: FastType;
  /** The date the fast's own marker is rendered on. */
  startDate: ISODate;
  /** When it began, so a day in the middle of a long fast can still say where it came from. */
  startTime: string;
  endDate: ISODate;
  endTime: string;
  /** The whole fast, not the part falling on any one day — what the reader is being told about. */
  totalHours: number;
  /** Null for an ad-hoc live-tracked fast with no linked plan — nothing to offer an "adjust" CTA for. */
  planId: string | null;
}

/** Every date a fast is still running through, *other than* its own start date (which already
 *  has its own marker) — i.e. the tail of any fast that crosses a calendar-day boundary,
 *  regardless of duration or the refeed threshold. A day in this map can't be tapped to start a
 *  new fast: something is already defined to still be running (or to have ended) on it. */
export function computeFastOccupiedDays(plans: FastPlan[], logs: FastLog[]): Record<ISODate, FastOccupiedInfo> {
  const result: Record<ISODate, FastOccupiedInfo> = {};
  const chosenEndMs: Record<ISODate, number> = {};

  for (const window of collectWindows(plans, logs)) {
    const startDate = fromUtcMs(window.startMs);
    const endDate = fromUtcMs(window.endMs);
    if (endDate === startDate) continue;

    for (const date of eachDate(startDate, endDate)) {
      if (date === startDate) continue;
      if (chosenEndMs[date] === undefined || window.endMs > chosenEndMs[date]) {
        chosenEndMs[date] = window.endMs;
        result[date] = {
          fastType: window.fastType,
          startDate,
          startTime: formatTime(window.startMs),
          endDate,
          endTime: formatTime(window.endMs),
          totalHours: Math.round(((window.endMs - window.startMs) / MS_PER_HOUR) * 10) / 10,
          planId: window.planId,
        };
      }
    }
  }

  return result;
}

/**
 * The hour on a later day from which a fast is worth marking on that day at all.
 *
 * A fast begun in the evening almost always crosses midnight, so "does it touch tomorrow" would
 * mark nearly every second day and mean nothing. Nine o'clock is the line because it is past
 * waking and past breakfast: a fast still running then shapes how that day has to be planned,
 * where one ending at 03:00 does not.
 */
export const CONTINUATION_VISIBLE_FROM = "09:00";

/**
 * Whether this fast is still running at CONTINUATION_VISIBLE_FROM on the given day — i.e.
 * whether the day should carry the fast's own symbol rather than only being blocked out.
 *
 * Days wholly inside a long fast always qualify; the last day depends on when it ends.
 */
export function runsPastMorning(info: FastOccupiedInfo, date: ISODate): boolean {
  if (date < info.endDate) return true;
  if (date > info.endDate) return false;
  return info.endTime >= CONTINUATION_VISIBLE_FROM;
}

/**
 * Hours of eating that must separate one fast ending from the next beginning.
 *
 * Without a floor, two sub-threshold fasts can be chained into one long one with a token gap —
 * two twelve-hour dry fasts thirty minutes apart is a twenty-four-hour dry fast that never met
 * the disclaimer at twenty-four hours. Four hours is wide enough not to interfere with the
 * pattern this exists to allow (twelve on, twelve off) and narrow enough not to forbid anything
 * a person would reasonably plan.
 *
 * Confirmed by the coach rather than guessed: it was a placeholder for months and she kept it
 * at four when asked.
 */
export const MIN_EATING_WINDOW_HOURS = 4;

function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/**
 * The earliest a new fast may start on a day an earlier one runs into — or null when that day
 * has no room for one.
 *
 * A day wholly inside a longer fast has none by definition. A day the fast merely ends on has
 * whatever is left after it finishes and the eating window has passed, unless that runs past
 * midnight, in which case the answer is again none.
 *
 * This is what makes consecutive overnight fasts plannable: a twelve-hour fast from 20:00 ends
 * at 08:00, and the evening of that same day was previously unreachable because the morning
 * belonged to the fast before it.
 */
export function earliestNextStartOn(info: FastOccupiedInfo, date: ISODate): string | null {
  if (date !== info.endDate) return null;
  const earliest = parseStartTime(info.endTime) + MIN_EATING_WINDOW_HOURS * 60;
  if (earliest >= 24 * 60) return null;
  return minutesToTime(earliest);
}

export interface RefeedDayInfo {
  /** The fast that produced this refeed window — determines whether the dry→water
   *  exception applies (only when this is "dry"). */
  sourceFastType: FastType;
  /** Last date still within the window, for display in the info dialog. */
  refeedUntil: ISODate;
  /** The exact date/time the source fast actually ended. When a date in this map equals
   *  sourceFastEndDate, part of that calendar day is still the fast's own tail (see
   *  computeFastOccupiedDays) — the info dialog uses this to say so precisely, and the
   *  dry→water exception uses sourceFastEndTime as the earliest allowed start time that day. */
  sourceFastEndDate: ISODate;
  sourceFastEndTime: string;
  planId: string | null;
}

/** Unions refeed windows from every plan/log with enough info to compute one, keyed by every
 *  ISODate the window touches (day-granular: a date is included if the window overlaps it at
 *  all). Where windows overlap on a date, the later-ending window wins, so `refeedUntil` always
 *  reflects the furthest-out date the user is actually still blocked through. */
export function computeRefeedDays(plans: FastPlan[], logs: FastLog[]): Record<ISODate, RefeedDayInfo> {
  const result: Record<ISODate, RefeedDayInfo> = {};
  const chosenEndMs: Record<ISODate, number> = {};

  for (const window of collectWindows(plans, logs)) {
    const durationHours = (window.endMs - window.startMs) / MS_PER_HOUR;
    if (durationHours < REFEED_THRESHOLD_HOURS) continue;

    // Clamped, so one bad record costs a fortnight of calendar at worst instead of months.
    // The log itself is left alone: this decides what to project from it, not what happened.
    const effectiveHours = Math.min(durationHours, MAX_PLAUSIBLE_FAST_HOURS);
    const refeedMultiplier = effectiveHours >= DOUBLE_REFEED_THRESHOLD_HOURS ? 2 : 1;
    const refeedEndMs = window.endMs + effectiveHours * refeedMultiplier * MS_PER_HOUR;
    const refeedUntil = fromUtcMs(refeedEndMs);
    for (const date of eachDate(fromUtcMs(window.endMs), refeedUntil)) {
      if (chosenEndMs[date] === undefined || refeedEndMs > chosenEndMs[date]) {
        chosenEndMs[date] = refeedEndMs;
        result[date] = {
          sourceFastType: window.fastType,
          refeedUntil,
          sourceFastEndDate: fromUtcMs(window.endMs),
          sourceFastEndTime: formatTime(window.endMs),
          planId: window.planId,
        };
      }
    }
  }

  return result;
}
