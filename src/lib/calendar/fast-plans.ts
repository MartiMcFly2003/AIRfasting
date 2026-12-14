import { yearMonthOf, type YearMonth } from "./date-utils";
import type { ISODate } from "./types";

export type FastType = "dry" | "water";

export interface FastPlan {
  id: string;
  plannedDate: ISODate;
  fastType: FastType;
  /** null = no duration target set. */
  plannedHours: number | null;
  /** Whether this is a fast in its own right, or a lighter support fast hung off the week’s
   *  deep fast. Only the weekly rhythm has the distinction — protocols 1 and 2 hang their
   *  fasts off the cycle rather than off each other, so every plan there is true and nothing
   *  reads it. True for every plan made before support fasts existed, which is what they were.
   *  See 20261214120000_fast_plan_deep_flag.sql. */
  isDeepFast: boolean;
  /** "HH:MM", 24h. Required by PlanFastDialog for any new/edited plan going forward — null
   *  only marks a plan created before this field existed ("legacy"), which the end-time
   *  display and refeed-window computation (src/lib/calendar/refeed.ts) simply skip rather
   *  than guessing a time. */
  startTime: string | null;
}

export interface FastLog {
  id: string;
  /** Null for an ad-hoc/free-tier fast that was never planned ahead of time. */
  planId: string | null;
  /** Calendar date this log applies to. For plan-linked logs this matches the plan's
   *  plannedDate; for ad-hoc logs it's the date the live fast was stopped on — needed since
   *  an ad-hoc log has no plan to derive a date from. */
  loggedDate: ISODate;
  fastType: FastType;
  /** Snapshot of the plan's target at log time; null for ad-hoc fasts (no target). */
  plannedHours: number | null;
  actualMinutes: number;
  /** Full ISO 8601 timestamps, set for live-tracked fasts (see CalendarTrackManager's
   *  handleStopFast). Null for fasts logged manually after the fact against a plan with no
   *  startTime — refeed-window computation falls back to plannedDate+startTime in that case. */
  startedAt: string | null;
  endedAt: string | null;
}

export function getPlansForMonth(plans: FastPlan[], month: YearMonth): FastPlan[] {
  return plans.filter((plan) => {
    const planMonth = yearMonthOf(plan.plannedDate);
    return planMonth.year === month.year && planMonth.month === month.month;
  });
}

export interface FastPlanSummary {
  waterCount: number;
  dryCount: number;
  avgWaterHours: number | null;
  avgDryHours: number | null;
}

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return Math.round((values.reduce((sum, n) => sum + n, 0) / values.length) * 10) / 10;
}

export function summarizePlannedFasts(plans: FastPlan[]): FastPlanSummary {
  const water = plans.filter((p) => p.fastType === "water");
  const dry = plans.filter((p) => p.fastType === "dry");
  return {
    waterCount: water.length,
    dryCount: dry.length,
    avgWaterHours: average(water.map((p) => p.plannedHours).filter((h): h is number => h !== null)),
    avgDryHours: average(dry.map((p) => p.plannedHours).filter((h): h is number => h !== null)),
  };
}

export function getLogForPlan(logs: FastLog[], planId: string): FastLog | undefined {
  return logs.find((log) => log.planId === planId);
}

export interface MonthlyFastAnalysis {
  month: YearMonth;
  plannedCount: number;
  loggedCount: number;
  plannedHoursTotal: number;
  actualHoursTotal: number;
  /** null when plannedCount is 0. */
  completionRate: number | null;
}

/** One entry per month that has at least one plan, newest first. */
export function summarizeRealizedVsPlanned(plans: FastPlan[], logs: FastLog[]): MonthlyFastAnalysis[] {
  const months = new Map<string, YearMonth>();
  for (const plan of plans) {
    const month = yearMonthOf(plan.plannedDate);
    months.set(`${month.year}-${month.month}`, month);
  }

  const rows = Array.from(months.values()).map((month) => {
    const monthPlans = getPlansForMonth(plans, month);
    const monthLogs = monthPlans
      .map((plan) => getLogForPlan(logs, plan.id))
      .filter((log): log is FastLog => log !== undefined);

    return {
      month,
      plannedCount: monthPlans.length,
      loggedCount: monthLogs.length,
      plannedHoursTotal: monthPlans.reduce((sum, p) => sum + (p.plannedHours ?? 0), 0),
      actualHoursTotal: Math.round((monthLogs.reduce((sum, l) => sum + l.actualMinutes, 0) / 60) * 10) / 10,
      completionRate: monthPlans.length > 0 ? monthLogs.length / monthPlans.length : null,
    };
  });

  return rows.sort((a, b) => b.month.year * 12 + b.month.month - (a.month.year * 12 + a.month.month));
}

/**
 * What a fast type is called on screen.
 *
 * "Air" is AIRfasting's word for a dry fast — no food and no water. The stored value stays
 * "dry": it is in every row of fast_plans and fast_logs, and renaming a column to change a
 * noun would be a migration in exchange for nothing.
 *
 * This exists because the word was being written out at the point of use, and three different
 * screens had drifted — the timer said "Air", the legend said "Air fast", and the planner still
 * said "Dry fast" about the very same thing. One function means the next change to the word is
 * one line, and a type that is added later cannot quietly go unlabelled.
 */
const FAST_TYPE_WORD: Record<FastType, string> = { dry: "Air", water: "Water" };

/** "Air" / "Water" — for a button, a chip, anywhere the word stands alone. */
export function fastTypeWord(type: FastType): string {
  return FAST_TYPE_WORD[type];
}

/** "Air fast" / "Water fast" — title case, for a label or a heading. */
export function fastTypeLabel(type: FastType): string {
  return `${FAST_TYPE_WORD[type]} fast`;
}

/** "air fast" / "water fast" — for the middle of a sentence. */
export function fastTypeLabelLower(type: FastType): string {
  return fastTypeLabel(type).toLowerCase();
}

/** "an" / "a" — the article the label needs. Exported for the one sentence that has to put
 *  something between the article and the label ("a 24h air fast"). */
export function fastTypeArticle(type: FastType): string {
  return /^[aeiou]/.test(fastTypeLabelLower(type)) ? "an" : "a";
}

/** "an air fast" / "a water fast". The article belongs here, not at the call site: it is a
 *  fact about the word, and a sentence should not have to know which word it is getting. */
export function fastTypeLabelWithArticle(type: FastType): string {
  return `${fastTypeArticle(type)} ${fastTypeLabelLower(type)}`;
}
