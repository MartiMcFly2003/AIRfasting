import { redirect } from "next/navigation";
import { TabBar } from "@/components/shell/TabBar";
import { TodayScreen } from "@/components/today/TodayScreen";
import { getPhaseDayInfo, type Track } from "@/lib/calendar";
import type { FastPlan } from "@/lib/calendar/fast-plans";
import {
  ACTIVE_FAST_COLUMNS,
  rowToActiveFast,
} from "@/lib/calendar/persistence/active-fast";
import { createClient } from "@/lib/supabase/server";

/**
 * The app's new front door.
 *
 * It opens on today rather than on a month, which is the whole point of the change: under a
 * third of everyone who ever signed up planned a single fast, and the first thing they met was
 * a calendar asking them to understand a method before doing anything with it.
 *
 * /calendar still exists and is still where planning happens. This screen is what sits in
 * front of it.
 */

export const dynamic = "force-dynamic";

/** Protocol 3 has no colour bands, so it has no phase to show. Those tracks get Inhale's
 *  neutral framing until the weekly-rhythm equivalent is designed. */
const BANDED: Track[] = ["menstrual", "moon_sync", "moon_sync_bridging"];

export default async function TodayPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/log-in");

  // Read once and handed to the client: the ring's dash offset is computed from it, and a
  // second reading a few milliseconds later is what a hydration mismatch is made of.
  const serverNow = new Date().getTime();

  const { data: profile } = await supabase
    .from("user_profiles")
    .select(`track, last_period_date, cycle_length, ${ACTIVE_FAST_COLUMNS}`)
    .eq("user_id", user.id)
    .single();

  if (!profile?.track) redirect("/onboarding");

  const today = new Date().toISOString().slice(0, 10) as FastPlan["plannedDate"];

  const [plansResult, logsResult, contentResult] = await Promise.all([
    supabase
      .from("fast_plans")
      .select("id, planned_date, fast_type, planned_hours, start_time")
      .eq("user_id", user.id)
      .gte("planned_date", today)
      .order("planned_date")
      .limit(1),
    supabase.from("fast_logs").select("id", { count: "exact", head: true }).eq("user_id", user.id),
    supabase.from("content").select("key, value"),
  ]);

  const nextRow = plansResult.data?.[0];
  const nextPlan: FastPlan | null = nextRow
    ? {
        id: nextRow.id,
        plannedDate: nextRow.planned_date as FastPlan["plannedDate"],
        fastType: nextRow.fast_type as FastPlan["fastType"],
        plannedHours: nextRow.planned_hours,
        startTime: nextRow.start_time,
      }
    : null;

  const track = profile.track as Track;
  const banded = BANDED.includes(track);
  const phaseInfo = banded
    ? getPhaseDayInfo(
        today,
        track === "menstrual" ? "menstrual" : "moon_sync",
        track === "menstrual"
          ? {
              cycleStartDate: (profile.last_period_date ?? today) as FastPlan["plannedDate"],
              cycleLength: profile.cycle_length ?? 28,
            }
          : undefined,
      )
    : null;

  const content = Object.fromEntries(
    (contentResult.data ?? []).map((row) => [row.key, row.value ?? ""]),
  );
  const phase = phaseInfo?.block ?? "inhale";

  return (
    <>
      <TodayScreen
        userId={user.id}
        initialActiveFast={rowToActiveFast(profile)}
        serverNow={serverNow}
        phase={phase}
        cycleDay={phaseInfo?.cycleDay ?? 1}
        fastingPossible={phaseInfo?.fastingPossible ?? true}
        nextPlan={nextPlan}
        foodGuidance={content[`food_${phase}`] ?? null}
        hasFasted={(logsResult.count ?? 0) > 0}
      />
      <TabBar />
    </>
  );
}
