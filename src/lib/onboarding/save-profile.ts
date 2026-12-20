import { deriveTrack } from "@/lib/calendar/track";
import { createClient } from "@/lib/supabase/client";
import { detectTimeZone } from "@/lib/user-timezone";
import { toOnboardingProfile } from "./build-profile";
import type { OnboardingAnswers, YesNo, YesNoNotSure } from "./types";

function toBooleanOrNull(value: YesNoNotSure | YesNo | undefined): boolean | null {
  if (value === "yes") return true;
  if (value === "no") return false;
  return null; // "not_sure" or unanswered
}

/** Upserts the wizard's answers into user_profiles. Reuses toOnboardingProfile()/deriveTrack()
 *  for the derivation itself — this function only adds the DB write on top. */
export async function saveOnboardingProfile(userId: string, answers: OnboardingAnswers): Promise<void> {
  const profile = toOnboardingProfile(answers);
  const track = deriveTrack(profile);

  const supabase = createClient();

  // The email-confirmation sign-up path (the common case once confirmation is enabled on a
  // project) never gets a chance to create the `users` row the way the immediate-session path
  // does in SignUpForm — so ensure it exists here too before writing user_profiles, which has
  // a foreign key to it.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { error: userError } = await supabase
    .from("users")
    .upsert({ id: userId, email: user?.email ?? null });
  if (userError) throw userError;

  const now = new Date().toISOString();
  // The consent screen pre-fills this from the browser, so an explicit answer is the normal
  // case; re-detecting covers a wizard where the list never loaded.
  const timezone = answers.timezone ?? detectTimeZone();
  const { error } = await supabase.from("user_profiles").upsert({
    user_id: userId,
    // Trimmed, and empty becomes null rather than an empty string, so the greeting has one
    // thing to test rather than two.
    first_name: answers.firstName?.trim() || null,
    gender: answers.gender ?? null,
    age: answers.age ?? null,
    plan_type: profile.planType,
    track: track === "no_calendar" ? null : track,
    last_period_date: answers.lastPeriodDate ?? null,
    dry_fasting_experience: toBooleanOrNull(answers.triedDryFasting),
    water_fasting_experience: toBooleanOrNull(answers.triedWaterFasting),
    goals: answers.goals ?? null,
    terms_accepted_at: answers.termsAccepted ? now : null,
    terms_version: answers.termsAccepted ? "v1.0" : null,
    health_data_consent_at: answers.healthDataConsent ? now : null,
    health_data_consent_version: answers.healthDataConsent ? "v1.0" : null,
    marketing_opt_in: answers.marketingOptIn ?? false,
    notifications_opt_in: answers.notificationsOptIn ?? false,
    // Answered deliberately on the consent screen, so the catch-up prompt on the calendar has
    // nothing to ask these accounts.
    notifications_prompt_answered_at: now,
    // Spread rather than a plain null so a re-run can't wipe a zone the person has since
    // chosen in Settings.
    // home_timezone is seeded alongside it: it is where a later trip returns to, and
    // onboarding is the one moment we can be confident somebody is telling us about home.
    ...(timezone
      ? { timezone, home_timezone: timezone, timezone_confirmed_at: now }
      : {}),
  });

  if (error) throw error;

  // user_profiles.last_period_date alone isn't enough — the calendar reads period history
  // from period_logs (it needs the full history, not just the latest date), so onboarding
  // needs to seed that first row too or a fresh menstrual/moon-sync user has an empty
  // history and cycle-phase math breaks immediately.
  if (answers.lastPeriodDate) {
    const { error: periodLogError } = await supabase
      .from("period_logs")
      .upsert(
        { user_id: userId, period_date: answers.lastPeriodDate },
        { onConflict: "user_id,period_date" },
      );
    if (periodLogError) throw periodLogError;
  }
}
