import { redirect } from "next/navigation";
import { TabBar } from "@/components/shell/TabBar";
import { TodayScreen } from "@/components/today/TodayScreen";
import {
  addDays,
  getPhaseDayInfo,
  TRACK_PROTOCOL,
  type MoonAnchors,
  type Track,
} from "@/lib/calendar";
import type { FastPlan } from "@/lib/calendar/fast-plans";
import { getMoonAnchorsForRange, getMoonHighlightsForRange } from "@/lib/calendar/moon-highlights";
import { FALLBACK_LOCATION, locationForTimeZone } from "@/lib/calendar/zone-location";
import { effectiveTimeZone } from "@/lib/timezone-preference";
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

/**
 * Protocol 3 — the weekly-rhythm tracks — has no colour bands, so no phase to show.
 *
 * Read from TRACK_PROTOCOL rather than from a list kept here. The list this replaces left out
 * gentle_starter, which is a Protocol 2 track: it drew moon bands on the calendar while this
 * screen showed it a phase it had made up. The phase a track has is a property of the track,
 * and only one place should get to say what it is.
 */
const hasPhases = (track: Track) => TRACK_PROTOCOL[track] !== "protocol3";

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
    .select(
      `first_name, track, last_period_date, cycle_length, timezone, home_timezone, timezone_reverts_on, ${ACTIVE_FAST_COLUMNS}`,
    )
    .eq("user_id", user.id)
    .single();

  if (!profile?.track) redirect("/onboarding");

  const today = new Date().toISOString().slice(0, 10) as FastPlan["plannedDate"];

  const [plansResult, logsResult, contentResult] = await Promise.all([
    supabase
      .from("fast_plans")
      .select("id, planned_date, fast_type, planned_hours, start_time, is_deep_fast")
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
        isDeepFast: nextRow.is_deep_fast,
      }
    : null;

  const track = profile.track as Track;
  const banded = hasPhases(track);

  // Only the moon-sync tracks need the ephemeris, and only for the one day being shown — so the
  // window is just wide enough to be sure it holds today's whole lunation: back far enough to
  // contain the New Moon that began it, forward far enough to contain the Full Moon that turns
  // it. The location comes from their confirmed zone, the same way the calendar resolves it, so
  // this screen and that one agree about which day a moon fell on.
  // The zone is resolved for everyone now, not just the moon-sync tracks. Sacred dates are
  // sacred whatever rhythm you follow, and the Coming Up row needs a sunrise to hang them on —
  // the same one the calendar uses, so the two screens never disagree about which day a moon
  // fell on.
  const zone = effectiveTimeZone(
    {
      timezone: profile.timezone,
      homeTimezone: profile.home_timezone,
      revertsOn: profile.timezone_reverts_on,
    },
    new Date(),
  );
  const { lat, lon } = locationForTimeZone(zone) ?? FALLBACK_LOCATION;

  let moonAnchors: MoonAnchors | undefined;
  if (banded && track !== "menstrual") {
    moonAnchors = await getMoonAnchorsForRange(addDays(today, -45), addDays(today, 45), lat, lon);
  }

  // The next sacred date, looking a lunation and a half ahead so there is always one to show.
  const upcomingMoons = await getMoonHighlightsForRange(
    addDays(today, 1),
    addDays(today, 45),
    lat,
    lon,
  );
  const nextMoonDate = (Object.keys(upcomingMoons) as (keyof typeof upcomingMoons)[])
    .sort()
    .at(0);
  const comingUp = nextMoonDate
    ? { date: nextMoonDate as string, type: upcomingMoons[nextMoonDate]! }
    : null;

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
        moonAnchors,
      )
    : null;

  const content = Object.fromEntries(
    (contentResult.data ?? []).map((row) => [row.key, row.value ?? ""]),
  );
  // Null, not a default phase: the tracks without one have nothing true to put here, and a
  // stand-in is what showed estrogen-supportive guidance to people with no cycle.
  const cyclePhase = phaseInfo
    ? {
        block: phaseInfo.block,
        cycleDay: phaseInfo.cycleDay,
        fastingPossible: phaseInfo.fastingPossible,
        foodGuidance: content[`food_${phaseInfo.block}`] ?? null,
      }
    : null;

  return (
    <>
      <TodayScreen
        userId={user.id}
        initialActiveFast={rowToActiveFast(profile)}
        serverNow={serverNow}
        cyclePhase={cyclePhase}
        nextPlan={nextPlan}
        hasFasted={(logsResult.count ?? 0) > 0}
        comingUp={comingUp}
        planIsToday={nextPlan?.plannedDate === today}
        firstName={profile.first_name ?? null}
        today={today}
        durationTip={content["education_duration"] ?? null}
      />
      <TabBar />
    </>
  );
}
