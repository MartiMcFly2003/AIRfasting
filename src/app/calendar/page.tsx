import { redirect } from "next/navigation";
import { ManageSubscriptionLink } from "@/components/billing/ManageSubscriptionLink";
import { PaymentIssueBanner } from "@/components/billing/PaymentIssueBanner";
import { CalendarTrackManager } from "@/components/calendar/CalendarTrackManager";
import { AppTabBar } from "@/components/rhythm/AppTabBar";
import { RhythmHeader } from "@/components/rhythm/RhythmHeader";
import { MonthNav } from "@/components/calendar/MonthNav";
import { TimeZoneConfirmDialog } from "@/components/calendar/TimeZoneConfirmDialog";
import { TimeZoneTravelDialog } from "@/components/calendar/TimeZoneTravelDialog";
import type { PauseReason } from "@/components/calendar/PauseDialogs";
import {
  addDays,
  daysInMonth,
  getPhaseDayInfo,
  TRACK_PROTOCOL,
  toISODate,
  type ISODate,
  type Track,
  type YearMonth,
} from "@/lib/calendar";
import type { FastLog, FastPlan } from "@/lib/calendar/fast-plans";
import { getMoonHighlightsForMonth, getMoonAnchorsForRange } from "@/lib/calendar/moon-highlights";
import { PHASE_LABELS } from "@/components/calendar/MonthCalendar";
import { rowToActiveFast } from "@/lib/calendar/persistence/active-fast";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { graceDaysRemaining, type DunningState } from "@/lib/billing/dunning";
import { FALLBACK_LOCATION, locationForTimeZone } from "@/lib/calendar/zone-location";
import { effectiveTimeZone } from "@/lib/timezone-preference";

const VALID_TRACKS = Object.keys(TRACK_PROTOCOL) as Track[];

interface CalendarPageProps {
  searchParams: Promise<{ year?: string; month?: string }>;
}

function parseYearMonth(params: { year?: string; month?: string }, fallback: YearMonth): YearMonth {
  const year = Number(params.year);
  const month = Number(params.month);
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return fallback;
  }
  return { year, month };
}

export default async function CalendarPage({ searchParams }: CalendarPageProps) {
  const params = await searchParams;
  const now = new Date();
  const currentMonth: YearMonth = { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 };

  const viewedMonth = parseYearMonth(params, currentMonth);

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
      "track, last_period_date, cycle_length, paused_reason, role, notifications_prompt_answered_at, timezone, home_timezone, timezone_reverts_on, timezone_confirmed_at, timezone_travel_declined, subscription_status, past_due_since, dunning_frozen_at, last_seen_at, active_fast_started_at, active_fast_type, active_fast_plan_id, active_fast_goal_hours, calendar_intro_seen_at, dry_fasting_experience",
    )
    .eq("user_id", user.id)
    .single();

  if (!profile?.track) redirect("/onboarding");

  const track = VALID_TRACKS.includes(profile.track as Track) ? (profile.track as Track) : "menstrual";
  const tier = profile.role === "premium" ? "premium" : "free";
  const initialPeriodDate = profile.last_period_date ?? undefined;
  const initialCycleLength = profile.cycle_length;
  const initialPause = profile.paused_reason ? { reason: profile.paused_reason as PauseReason } : null;

  const [periodLogsResult, noPeriodMonthsResult, fastPlansResult, fastLogsResult, contentResult] = await Promise.all([
    supabase
      .from("period_logs")
      .select("period_date")
      .eq("user_id", user.id)
      .order("period_date", { ascending: true }),
    supabase
      .from("no_period_months")
      .select("month_date")
      .eq("user_id", user.id)
      .order("month_date", { ascending: true }),
    supabase
      .from("fast_plans")
      .select("id, planned_date, fast_type, planned_hours, start_time, is_deep_fast")
      .eq("user_id", user.id)
      .order("planned_date", { ascending: true }),
    supabase
      .from("fast_logs")
      .select("id, plan_id, logged_date, fast_type, planned_hours, actual_minutes, started_at, ended_at")
      .eq("user_id", user.id),
    supabase.from("content").select("key, value").in("key", [
      "education_duration",
      "prep_day_before",
      "refeed_day_after",
      "food_inhale",
      "food_bloom",
      "food_radiate",
      "food_exhale",
    ]),
  ]);

  const initialPeriodHistory: ISODate[] = (periodLogsResult.data ?? []).map((row) => row.period_date as ISODate);
  const initialNoPeriodMonths: ISODate[] = (noPeriodMonthsResult.data ?? []).map(
    (row) => row.month_date as ISODate,
  );
  const initialFastPlans: FastPlan[] = (fastPlansResult.data ?? []).map((row) => ({
    id: row.id,
    plannedDate: row.planned_date as ISODate,
    fastType: row.fast_type as FastPlan["fastType"],
    plannedHours: row.planned_hours,
    startTime: row.start_time,
    isDeepFast: row.is_deep_fast,
  }));
  const initialFastLogs: FastLog[] = (fastLogsResult.data ?? []).map((row) => ({
    id: row.id,
    planId: row.plan_id,
    loggedDate: row.logged_date as ISODate,
    fastType: row.fast_type as FastLog["fastType"],
    plannedHours: row.planned_hours,
    actualMinutes: row.actual_minutes,
    startedAt: row.started_at,
    endedAt: row.ended_at,
  }));
  const content: Record<string, string> = Object.fromEntries(
    (contentResult.data ?? []).map((row) => [row.key, row.value ?? ""]),
  );

  const isCurrentMonth = viewedMonth.year === currentMonth.year && viewedMonth.month === currentMonth.month;
  const isForecasted =
    viewedMonth.year * 12 + viewedMonth.month > currentMonth.year * 12 + currentMonth.month;

  const monthLabel = new Date(Date.UTC(viewedMonth.year, viewedMonth.month - 1, 1)).toLocaleDateString(
    "en-US",
    { month: "long", year: "numeric", timeZone: "UTC" },
  );

  // A failing renewal is surfaced in the app as well as by email, because the freeze takes the
  // "Manage subscription" link away with premium and this banner carries the only remaining way
  // back to the billing portal.
  const dunning: DunningState = {
    subscriptionStatus: profile.subscription_status,
    pastDueSince: profile.past_due_since,
    frozenAt: profile.dunning_frozen_at,
  };
  const showPaymentIssue = profile.subscription_status === "past_due";

  // Somebody opened the app: the only place that gets recorded. Throttled to an hour because
  // the question is whether they still turn up, not when exactly — and a write on every
  // navigation would cost more than the answer is worth.
  //
  // Service role, because a user must not be able to set their own last-seen, and awaited
  // rather than fired and forgotten, since a serverless response ending can cut a loose promise
  // off mid-flight. Failure is swallowed: this is telemetry, and it must never cost somebody
  // their calendar.
  const lastSeen = profile.last_seen_at ? Date.parse(profile.last_seen_at) : 0;
  if (now.getTime() - lastSeen > 60 * 60 * 1000) {
    try {
      await createServiceRoleClient()
        .from("user_profiles")
        .update({ last_seen_at: now.toISOString() })
        .eq("user_id", user.id);
    } catch (error) {
      console.error("last_seen_at update failed", error);
    }
  }

  // Two time-zone questions, and at most one of them is worth asking at a time.
  //
  // Confirmation comes first and outranks travel: an account that has never confirmed a zone
  // has nothing meaningful to compare the device against, so "you seem to have moved" would be
  // noise. Everyone existing today lands here once, because a zone we detected for somebody is
  // not a zone they told us.
  const needsTimeZoneConfirmation = profile.timezone_confirmed_at == null;
  const currentZone = effectiveTimeZone(
    {
      timezone: profile.timezone,
      homeTimezone: profile.home_timezone,
      revertsOn: profile.timezone_reverts_on,
    },
    now,
  );

  // Derived from the zone they confirmed, so the sunrise these observances hang on is their
  // sunrise. Falls back only when we have no zone at all.
  const location = locationForTimeZone(currentZone) ?? FALLBACK_LOCATION;

  // Two things from the same ephemeris: the markers for this month, and the real moon dates the
  // moon-sync track anchors its blocks to. Padded 45 days each way so that every lunation the
  // month touches is covered whole — back, so the lunation the 1st belongs to has already begun
  // inside the window, and forward, so the one the last day belongs to has its Full Moon in it.
  // A lunation missing either end silently falls back to the old proportional approximation.
  const [moonHighlights, moonAnchors] = await Promise.all([
    getMoonHighlightsForMonth(viewedMonth, location.lat, location.lon),
    getMoonAnchorsForRange(
      addDays(toISODate(viewedMonth, 1), -45),
      addDays(toISODate(viewedMonth, daysInMonth(viewedMonth)), 45),
      location.lat,
      location.lon,
    ),
  ]);
  const todayISO = isCurrentMonth ? toISODate(viewedMonth, now.getUTCDate()) : undefined;

  // What the header says under the title. Only the banded tracks have a phase and a cycle day
  // to report — the weekly rhythm and the no-cycle track are not laid out in blocks, so they get
  // the plain line rather than a phase invented for them.
  const todayForHeader = toISODate(currentMonth, now.getUTCDate());
  //
  // The menstrual track throws without a cycle rather than guessing one, so somebody who has
  // not logged a period yet gets the plain line instead of a crashed calendar. That is most of
  // the first session for a new account.
  const isBanded = track !== "weekly_rhythm" && track !== "no_cycle";
  const hasCycleToBandWith = track !== "menstrual" || initialPeriodDate != null;
  let standfirst = "Your month at a glance";
  if (isBanded && hasCycleToBandWith) {
    const info = getPhaseDayInfo(
      todayForHeader,
      track,
      initialPeriodDate
        ? { cycleStartDate: initialPeriodDate, cycleLength: initialCycleLength ?? 28 }
        : undefined,
      moonAnchors,
    );
    standfirst = `${PHASE_LABELS[info.block]} · Day ${info.cycleDay} · ${
      info.fastingPossible ? "Fast-friendly" : "Nourish"
    }`;
  }

  return (
    /* The shell the rest of the app is moving into: the halo header, and a bottom bar that is
       always there. The calendar itself is unchanged underneath it — everything that plans a
       fast, logs a period or runs the timer is the same code it was. */
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-ground">
      <RhythmHeader monthLabel={monthLabel.toUpperCase()} title="Your rhythm" standfirst={standfirst} />

      <main className="flex flex-1 flex-col items-center gap-8 px-6 pt-5 pb-8">
        {showPaymentIssue && (
          <PaymentIssueBanner
            frozen={profile.dunning_frozen_at != null}
            daysRemaining={graceDaysRemaining(dunning, now)}
          />
        )}

        {needsTimeZoneConfirmation ? (
          <TimeZoneConfirmDialog
            userId={user.id}
            savedTimeZone={profile.timezone}
            needsOptIn={profile.notifications_prompt_answered_at == null}
          />
        ) : (
          currentZone && (
            <TimeZoneTravelDialog
              userId={user.id}
              currentZone={currentZone}
              declinedZone={profile.timezone_travel_declined}
            />
          )
        )}

        <MonthNav
          current={viewedMonth}
          monthLabel={monthLabel}
          isCurrentMonth={isCurrentMonth}
          isForecasted={isForecasted}
        />

        <CalendarTrackManager
          initialActiveFast={rowToActiveFast(profile)}
          serverNow={serverNow}
          initialTrack={track}
          tier={tier}
          viewedMonth={viewedMonth}
          todayISO={todayISO}
          moonHighlights={moonHighlights}
          moonAnchors={moonAnchors}
          monthLabel={monthLabel}
          content={content}
          initialPeriodDate={initialPeriodDate}
          userId={user.id}
          initialPeriodHistory={initialPeriodHistory}
          initialNoPeriodMonths={initialNoPeriodMonths}
          initialFastPlans={initialFastPlans}
          initialFastLogs={initialFastLogs}
          initialCycleLength={initialCycleLength}
          initialPause={initialPause}
          initialDryFastingExperience={profile.dry_fasting_experience}
          introSeen={profile.calendar_intro_seen_at !== null}
        />

        {tier === "premium" && <ManageSubscriptionLink />}
      </main>

      <AppTabBar active="rhythm" />
    </div>
  );
}
