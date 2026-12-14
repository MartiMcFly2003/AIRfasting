import type { FastLog } from "./fast-plans";

/**
 * The lengths a deep fast is offered at.
 *
 * The coach's four, and until now they existed only in her protocol: the planner had a free
 * hours field and nothing else, so "the deep-fast choices" were a thing she could describe and
 * nobody could tap. The field stays — somebody who wants 18 hours should have them — but these
 * are what the dialog offers first.
 */
export const DEEP_FAST_HOURS = [16, 24, 36, 48] as const;

/**
 * How an Air fast is built up to, in hours.
 *
 * Air is AIRfasting's word for a dry fast — no food and no water — and it is the one that has
 * to be grown into rather than chosen. The coach's ladder: sixteen hours, then twenty, then
 * twenty-four, each step earned by having actually completed the one below it. Past
 * twenty-four the ladder ends and the full choices open.
 *
 * Twenty is not one of DEEP_FAST_HOURS, and that is not an oversight on either side: the
 * ladder is a different question from the menu. A step is the single length offered while
 * climbing, and the menu is what is offered once there is a choice to make.
 */
export const AIR_FAST_LADDER = [16, 20, 24] as const;

/**
 * The next Air-fast length this person should be offered, or null if they are off the ladder.
 *
 * Off the ladder means either that they have completed an Air fast at the top of it, or that
 * they have said they are an experienced faster — which onboarding already asks ("have you
 * tried dry fasting?") and nothing has ever read until now. The planner also lets them say it
 * there, since somebody meeting the ladder for the first time is exactly the person who did
 * not think to claim it months ago.
 *
 * Judged on what was actually *logged*, not planned: a 24-hour fast you wrote down and did not
 * do has not taught your body anything.
 */
export function nextAirFastStep(
  fastLogs: FastLog[],
  experienced: boolean | null | undefined,
): number | null {
  if (experienced) return null;
  const longestHours = fastLogs.reduce(
    (longest, log) => (log.fastType === "dry" ? Math.max(longest, log.actualMinutes / 60) : longest),
    0,
  );
  return AIR_FAST_LADDER.find((hours) => longestHours < hours) ?? null;
}
