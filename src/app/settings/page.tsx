import { redirect } from "next/navigation";
import { LogOutButton } from "@/components/auth/LogOutButton";
import { NameSection } from "@/components/settings/NameSection";
import { DeleteAccountSection } from "@/components/settings/DeleteAccountSection";
import { NotificationPreferencesSection } from "@/components/settings/NotificationPreferencesSection";
import { ChangeRhythmSection } from "@/components/settings/ChangeRhythmSection";
import { RhythmRecordSection } from "@/components/settings/RhythmRecordSection";
import { TimeZoneSection } from "@/components/settings/TimeZoneSection";
import { TRACK_PROTOCOL, type ISODate, type Track } from "@/lib/calendar";
import type { FastLog, FastPlan } from "@/lib/calendar/fast-plans";
import { createClient } from "@/lib/supabase/server";

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/log-in");

  const { data: profile } = await supabase
    .from("user_profiles")
    .select(
      "first_name, subscription_status, notifications_opt_in, marketing_opt_in, timezone, home_timezone, timezone_reverts_on, fast_reminder_24h_opt_in, fast_reminder_1h_opt_in, track, role",
    )
    .eq("user_id", user.id)
    .single();

  // The same four tables the calendar reads. They are loaded here rather than handed over from
  // there because these two screens are reached independently — and because a write made here
  // calls router.refresh(), which re-runs this query rather than the calendar's.
  const [periodLogsResult, noPeriodMonthsResult, fastPlansResult, fastLogsResult] = await Promise.all([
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
  ]);

  const periodHistory: ISODate[] = (periodLogsResult.data ?? []).map((row) => row.period_date as ISODate);
  const noPeriodMonths: ISODate[] = (noPeriodMonthsResult.data ?? []).map(
    (row) => row.month_date as ISODate,
  );
  const fastPlans: FastPlan[] = (fastPlansResult.data ?? []).map((row) => ({
    id: row.id,
    plannedDate: row.planned_date as ISODate,
    fastType: row.fast_type as FastPlan["fastType"],
    plannedHours: row.planned_hours,
    startTime: row.start_time,
    isDeepFast: row.is_deep_fast,
  }));
  const fastLogs: FastLog[] = (fastLogsResult.data ?? []).map((row) => ({
    id: row.id,
    planId: row.plan_id,
    loggedDate: row.logged_date as ISODate,
    fastType: row.fast_type as FastLog["fastType"],
    plannedHours: row.planned_hours,
    actualMinutes: row.actual_minutes,
    startedAt: row.started_at,
    endedAt: row.ended_at,
  }));

  // Only the two banded protocols keep a period history. The weekly rhythm and the no-cycle
  // track have none, so the panel would be an empty box asking for dates that do not apply.
  const protocol = TRACK_PROTOCOL[profile?.track as Track] ?? "protocol1";
  const showCycleHistory = protocol === "protocol1" || protocol === "protocol2";

  return (
    <main className="flex flex-1 flex-col items-center gap-10 px-6 py-16">
      <h1 className="font-heading text-2xl tracking-wide text-ivory">Me</h1>

      <RhythmRecordSection
        userId={user.id}
        tier={profile?.role === "premium" ? "premium" : "free"}
        todayISO={new Date().toISOString().slice(0, 10) as ISODate}
        showCycleHistory={showCycleHistory}
        initialPeriodHistory={periodHistory}
        initialNoPeriodMonths={noPeriodMonths}
        fastPlans={fastPlans}
        fastLogs={fastLogs}
      />

      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6 shadow-[0_8px_30px_rgba(120,84,28,0.10)]">
        <h2 className="font-heading text-2xl tracking-wide text-ivory">Account settings</h2>
        {profile && (
          <div className="mt-6">
            <NameSection userId={user.id} initialFirstName={profile.first_name ?? null} />
          </div>
        )}
        {profile && (
          <div className="mt-6 border-t border-ivory/10 pt-6">
            <NotificationPreferencesSection
              userId={user.id}
              initialNotificationsOptIn={profile.notifications_opt_in ?? false}
              initialMarketingOptIn={profile.marketing_opt_in ?? false}
              initialReminder24h={profile.fast_reminder_24h_opt_in ?? true}
              initialReminder1h={profile.fast_reminder_1h_opt_in ?? true}
            />
          </div>
        )}
        {profile?.track && (
          <div className="mt-6 border-t border-ivory/10 pt-6">
            <ChangeRhythmSection userId={user.id} track={profile.track as Track} />
          </div>
        )}
        {profile && (
          <div className="mt-6 border-t border-ivory/10 pt-6">
            <TimeZoneSection
              userId={user.id}
              initialTimeZone={profile.timezone ?? null}
              initialHomeTimeZone={profile.home_timezone ?? null}
              initialRevertsOn={profile.timezone_reverts_on ?? null}
            />
          </div>
        )}
        <div className="mt-6 border-t border-ivory/10 pt-6">
          <DeleteAccountSection subscriptionStatus={profile?.subscription_status ?? null} />
        </div>
        {/* Logging out lived under the calendar, which is now a tab in a shell rather than a
            page with links at the foot of it. This is the screen that tab points at, so this is
            where it belongs. */}
        <div className="mt-6 flex justify-center border-t border-ivory/10 pt-6">
          <LogOutButton />
        </div>
      </div>
    </main>
  );
}
