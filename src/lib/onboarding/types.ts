import type { ISODate } from "@/lib/calendar";

export type Gender = "woman" | "man" | "self_describe" | "prefer_not_to_say";
export type CycleStatus = "regular" | "irregular" | "no_periods" | "not_sure";
export type YesNoNotSure = "yes" | "no" | "not_sure";
export type YesNo = "yes" | "no";
export type EdHistory = "current" | "past_working_through" | "past_recovered" | "no" | "prefer_not_to_say";
export type BingeEating = "often" | "sometimes" | "rarely_never" | "prefer_not_to_say";
export type HealthCondition =
  | "diabetes"
  | "heart_condition"
  | "kidney_disease"
  | "breastfeeding"
  | "medication"
  | "other"
  | "none";
export type Goal =
  | "weight_loss"
  | "hormonal_balance"
  | "cycle_awareness"
  | "spiritual_practice"
  | "general_wellness"
  | "energy"
  | "other";

/**
 * Full wizard answer state — a superset of OnboardingProfile (track.ts): carries fields
 * deriveTrack never sees (age, fasting history, raw Q29/Q29b answers, goals). build-profile.ts
 * maps this down to the OnboardingProfile contract once the wizard completes.
 */
export interface OnboardingAnswers {
  /**
   * What to call them. Optional on purpose: the greeting leaves it out rather than falling
   * back to a placeholder, so refusing to give one costs nothing.
   */
  firstName?: string;
  gender?: Gender;
  age?: number;
  cycleStatus?: CycleStatus;
  lastPeriodDate?: ISODate | null;
  monthsSinceLastPeriod?: number | null;
  triedDryFasting?: YesNoNotSure;
  triedWaterFasting?: YesNo;
  edHistory?: EdHistory;
  bingeEating?: BingeEating;
  healthConditions?: HealthCondition[];
  /** Hard-blocks calendar generation, no override — a genuine medical contraindication. */
  pregnant?: YesNo;
  /** Soft gate like the ED/binge one — nudges toward a coach but doesn't block. */
  tryingToConceive?: YesNo;
  /** Set when the wizard's CoachGateScreen self-attestation button is clicked — overrides the
   *  ED/binge safety gate so build-profile.ts's re-computation of it doesn't re-block the same
   *  person who already confirmed they have coach support. */
  coachSupportConfirmed?: boolean;
  goals?: Goal[];
  termsAccepted?: boolean;
  healthDataConsent?: boolean;
  marketingOptIn?: boolean;
  notificationsOptIn?: boolean;
  /** IANA zone chosen on the consent screen, defaulted to whatever the browser reports. Kept
   *  here rather than re-detected at save time so a correction made on that screen survives. */
  timezone?: string | null;
}
