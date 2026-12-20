import { redirect } from "next/navigation";
import { LogOutButton } from "@/components/auth/LogOutButton";
import { NameSection } from "@/components/settings/NameSection";
import { DeleteAccountSection } from "@/components/settings/DeleteAccountSection";
import { NotificationPreferencesSection } from "@/components/settings/NotificationPreferencesSection";
import { TimeZoneSection } from "@/components/settings/TimeZoneSection";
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
      "first_name, subscription_status, notifications_opt_in, marketing_opt_in, timezone, home_timezone, timezone_reverts_on, fast_reminder_24h_opt_in, fast_reminder_1h_opt_in",
    )
    .eq("user_id", user.id)
    .single();

  return (
    <main className="flex flex-1 flex-col items-center px-6 py-16">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6 shadow-[0_8px_30px_rgba(120,84,28,0.10)]">
        <h1 className="font-heading text-2xl tracking-wide text-ivory">Account settings</h1>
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
