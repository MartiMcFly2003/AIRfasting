import type { ActiveFast } from "@/lib/calendar/use-active-fast";
import type { FastType } from "@/lib/calendar/fast-plans";
import { createClient } from "@/lib/supabase/client";

/** The four columns that together say "a fast is running". */
interface ActiveFastRow {
  active_fast_started_at: string | null;
  active_fast_type: string | null;
  active_fast_plan_id: string | null;
  active_fast_goal_hours: number | null;
}

/**
 * Reads the four columns as one thing, or null when nothing is running.
 *
 * A started_at with no type is not a running fast — it is a half-written row — so the start
 * time alone is not enough to say yes. Shared by the server pages that seed the screen and by
 * any client that wants to re-check.
 */
export function rowToActiveFast(row: ActiveFastRow | null | undefined): ActiveFast | null {
  if (!row?.active_fast_started_at || !row.active_fast_type) return null;
  return {
    startedAt: row.active_fast_started_at,
    fastType: row.active_fast_type as FastType,
    planId: row.active_fast_plan_id,
    goalHours: row.active_fast_goal_hours == null ? null : Number(row.active_fast_goal_hours),
  };
}

/** The columns to select wherever a screen needs to know whether a fast is running. */
export const ACTIVE_FAST_COLUMNS =
  "active_fast_started_at, active_fast_type, active_fast_plan_id, active_fast_goal_hours";

export async function saveActiveFast(userId: string, fast: ActiveFast): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from("user_profiles")
    .update({
      active_fast_started_at: fast.startedAt,
      active_fast_type: fast.fastType,
      active_fast_plan_id: fast.planId,
      active_fast_goal_hours: fast.goalHours ?? null,
    })
    .eq("user_id", userId);
  if (error) throw error;
}

/** Clears all four together — a type left behind without a start time would read as corrupt. */
export async function clearActiveFast(userId: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from("user_profiles")
    .update({
      active_fast_started_at: null,
      active_fast_type: null,
      active_fast_plan_id: null,
      active_fast_goal_hours: null,
    })
    .eq("user_id", userId);
  if (error) throw error;
}
