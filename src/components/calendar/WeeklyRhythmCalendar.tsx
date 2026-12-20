"use client";

import {
  deepFastingWeekdaysInWeek,
  getWeeklyDayLabel,
  type ISODate,
  type MoonHighlightType,
  type Tier,
  type WeeklyDayLabel,
} from "@/lib/calendar";
import type { FastLog, FastPlan } from "@/lib/calendar/fast-plans";
import type { FastOccupiedInfo, RefeedDayInfo } from "@/lib/calendar/refeed";
import { earliestNextStartOn, runsPastMorning } from "@/lib/calendar/refeed";
import { suggestedDeepFastDay } from "@/lib/calendar/moon-suggestions";
import { FAST_MARKER_STYLE } from "./MonthCalendar";
import { EkadashiSparkleIcon, FullMoonIcon, NewMoonIcon } from "./MoonIcons";
import { StopIcon } from "./PhaseIcons";
import { MARKER_DOT_INTERACTIVE, markerDotClass, markerHitClass } from "./markerHit";

const MOON_HIGHLIGHT_ICONS: Record<MoonHighlightType, (props: React.SVGProps<SVGSVGElement>) => React.JSX.Element> = {
  new_moon: NewMoonIcon,
  full_moon: FullMoonIcon,
  ekadashi: EkadashiSparkleIcon,
};
const MOON_HIGHLIGHT_LABELS: Record<MoonHighlightType, string> = {
  new_moon: "New Moon",
  full_moon: "Full Moon",
  ekadashi: "Ekadashi",
};

const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** No menstrual/lunar phase behind this protocol, so these reuse the app's general accent
 *  tokens (coral/silver/yellow) rather than the cycle-phase colours — deliberately a different
 *  palette from Protocols 1/2's Rise/Bloom/Radiate/Rest. Coral and yellow are used instead of
 *  coral and gold specifically because gold sits too close to coral in hue to read as a
 *  distinct colour at a glance — yellow gives real separation. Opacity is noticeably higher
 *  than Protocols 1/2's phase washes too, since a single quiet tint read as barely-there. */
const DAY_STYLES: Record<
  WeeklyDayLabel,
  { bg: string; todayBg: string; border: string; ring: string; text: string; solidBg: string; glow: string; label: string }
> = {
  fasting: {
    bg: "bg-gold-soft/15",
    todayBg: "bg-gold-soft/22",
    border: "border-gold",
    ring: "ring-gold",
    text: "text-gold",
    solidBg: "bg-gold",
    glow: "shadow-[0_0_10px_var(--color-gold-soft)]",
    label: "Support",
  },
  // The prep day belongs to the deep fast rather than standing on its own, so it is the deep
  // fast’s own colour at a fraction of the weight — the same family, quieter. Separating it by
  // hue instead would have meant a fifth colour in a four-colour palette, and the two days that
  // would then look least alike are the two that belong together.
  prep: {
    bg: "bg-sea-soft/12",
    todayBg: "bg-sea-soft/22",
    border: "border-sea-soft",
    ring: "ring-sea-soft",
    text: "text-ink-muted",
    solidBg: "bg-sea-soft",
    glow: "shadow-[0_0_10px_var(--color-sea-soft)]",
    label: "Prep",
  },
  deep_fasting: {
    bg: "bg-sea-soft/25",
    todayBg: "bg-sea-soft/40",
    border: "border-sea",
    ring: "ring-sea",
    text: "text-sea",
    solidBg: "bg-action",
    glow: "shadow-[0_0_10px_var(--color-sea-soft)]",
    label: "Deep fast",
  },
  rest: {
    bg: "bg-ink/12",
    todayBg: "bg-ink/22",
    border: "border-ink-muted",
    ring: "ring-ink-muted",
    text: "text-ink",
    solidBg: "bg-ink-muted",
    glow: "shadow-[0_0_10px_var(--color-ink-muted)]",
    label: "Nourish",
  },
  unplanned: {
    bg: "bg-ink/5",
    todayBg: "bg-ink/16",
    border: "border-ink/10",
    ring: "ring-ink/25",
    text: "text-ink-muted",
    solidBg: "bg-ink/40",
    glow: "shadow-[0_0_10px_theme(colors.ink/40%)]",
    label: "Unplanned",
  },
};

/** Plain style used for every day of a week that hasn't had its deep-fast day defined yet —
 *  matches DAY_STYLES.unplanned regardless of what the underlying schedule would label the
 *  day, since nothing should read as "decided" until the person actually plans something. */
const PLAIN_STYLE = DAY_STYLES.unplanned;

export interface WeeklyRhythmCalendarProps {
  year: number;
  /** 1-12 */
  month: number;
  days: ISODate[];
  todayISO?: string;
  moonHighlights?: Partial<Record<ISODate, MoonHighlightType>>;
  onMoonHighlightClick?: (date: ISODate, type: MoonHighlightType) => void;
  fastPlans?: FastPlan[];
  fastLogs?: FastLog[];
  /** Click on a day in a week whose deep-fast day(s) aren't fully decided yet, premium only —
   *  undefined on free tier. Saving the plan is all that's needed; the day's label and the
   *  rest of its week recompute automatically from the plans that exist. */
  onDefineDeepFastDay?: (date: ISODate) => void;
  /** Click on a non-deep-fast day within an already-decided week, premium only — plans a
   *  regular (shorter) fast there. */
  onPlanSupportFast?: (date: ISODate) => void;
  onEditPlan?: (plan: FastPlan) => void;
  onLogActualHours?: (plan: FastPlan) => void;
  /** Free tier — shown instead of defining/planning when the gated callbacks above are absent. */
  onLockedInteraction?: () => void;
  /** True while the "+ Add a 2nd deep-fast day" action is armed — the next eligible click
   *  (a support/rest day in a week that already has exactly one deep-fast day) defines that
   *  day as the week's second deep-fast day instead of its usual behaviour. */
  armedForSecondDeepFastDay?: boolean;
  /** Days blocked for refeeding after a long fast (see src/lib/calendar/refeed.ts). */
  refeedDays?: Record<ISODate, RefeedDayInfo>;
  onRefeedDayClick?: (date: ISODate) => void;
  /** Days still occupied by an earlier fast's tail — a date already in refeedDays (the source
   *  fast's own end date) renders as a refeed marker instead. */
  occupiedDays?: Record<ISODate, FastOccupiedInfo>;
  onOccupiedDayClick?: (date: ISODate) => void;
  /** Tapping a day an earlier fast runs into, which still has room for another one later. */
  onPlanAfterOccupied?: (date: ISODate) => void;
  activeFastPlanId?: string | null;
  /** Free tier can't create fastPlans at all, so any existing plan marker rendered under free
   *  tier is by definition leftover trial/premium data — dimmed as a reactivation lever. */
  tier: Tier;
}

export function WeeklyRhythmCalendar({
  year,
  month,
  days,
  todayISO,
  moonHighlights,
  onMoonHighlightClick,
  fastPlans,
  fastLogs,
  onDefineDeepFastDay,
  onPlanSupportFast,
  onEditPlan,
  onLogActualHours,
  onLockedInteraction,
  armedForSecondDeepFastDay,
  refeedDays,
  onRefeedDayClick,
  occupiedDays,
  onOccupiedDayClick,
  onPlanAfterOccupied,
  activeFastPlanId,
  tier,
}: WeeklyRhythmCalendarProps) {
  const firstOfMonth = new Date(Date.UTC(year, month - 1, 1));
  const jsWeekday = firstOfMonth.getUTCDay();
  const leadingBlanks = jsWeekday === 0 ? 6 : jsWeekday - 1;

  const cells: (ISODate | null)[] = [...Array(leadingBlanks).fill(null), ...days];
  while (cells.length % 7 !== 0) cells.push(null);

  const fastPlanByDate = new Map<ISODate, FastPlan>();
  for (const plan of fastPlans ?? []) fastPlanByDate.set(plan.plannedDate, plan);
  const fastLogByPlanId = new Map<string, FastLog>();
  for (const log of fastLogs ?? []) if (log.planId) fastLogByPlanId.set(log.planId, log);
  const adHocLogByDate = new Map<ISODate, FastLog>();
  for (const log of fastLogs ?? []) if (!log.planId) adHocLogByDate.set(log.loggedDate, log);

  function handleCellBodyClick(date: ISODate, dayLabel: WeeklyDayLabel, existingPlan: FastPlan | undefined) {
    if (existingPlan || refeedDays?.[date]) return;
    const occupied = occupiedDays?.[date];
    if (occupied) {
      const earliest = onPlanAfterOccupied ? earliestNextStartOn(occupied, date) : null;
      if (earliest) onPlanAfterOccupied?.(date);
      return;
    }
    const weekDeepFastCount = deepFastingWeekdaysInWeek(date, fastPlans ?? []).length;

    if (armedForSecondDeepFastDay) {
      // Only a support/rest day in a week that already has exactly one deep-fast day is a
      // valid target — anything else is a no-op so a stray tap can't reassign an already-
      // decided day or silently do something in an unrelated week.
      if (weekDeepFastCount === 1 && dayLabel !== "deep_fasting") {
        if (onDefineDeepFastDay) onDefineDeepFastDay(date);
        else onLockedInteraction?.();
      }
      return;
    }

    if (weekDeepFastCount === 0) {
      // Nothing chosen yet this week — any day can become its deep-fast day.
      if (onDefineDeepFastDay) onDefineDeepFastDay(date);
      else onLockedInteraction?.();
      return;
    }

    // This week's deep-fast day (or days) are already decided — only support days are further
    // plannable, the nourish day is deliberately not a fasting day at all.
    if (dayLabel !== "fasting") return;
    if (onPlanSupportFast) onPlanSupportFast(date);
    else onLockedInteraction?.();
  }

  return (
    <div className="w-full max-w-xl">
      <div className="mb-3 grid grid-cols-7 gap-1.5">
        {WEEKDAY_LABELS.map((label) => (
          <div key={label} className="text-center font-accent text-xs uppercase tracking-wider text-silver">
            {label}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((date, i) => {
          if (!date) return <div key={`blank-${i}`} />;

          const dayLabel: WeeklyDayLabel = getWeeklyDayLabel(date, fastPlans ?? []);
          const existingPlan = fastPlanByDate.get(date);
          const isDecided = dayLabel !== "unplanned";
          const style = isDecided ? DAY_STYLES[dayLabel] : PLAIN_STYLE;
          const isToday = date === todayISO;
          const dayNumber = Number(date.slice(8, 10));
          const moonHighlight = moonHighlights?.[date];
          const MoonIcon = moonHighlight ? MOON_HIGHLIGHT_ICONS[moonHighlight] : null;

          // Where this week's deep fast is proposed: on the moon date itself, or within two
          // days of one. Only while the week has not chosen yet and the day is free — once a
          // deep fast exists the week has its answer and a proposal would be noise.
          const suggestedDeepFast =
            dayLabel === "unplanned" && !existingPlan && !refeedDays?.[date] && !occupiedDays?.[date]
              ? suggestedDeepFastDay(date, moonHighlights ?? {})
              : null;

          return (
            <div
              key={date}
              onClick={() => handleCellBodyClick(date, dayLabel, existingPlan)}
              className={`relative aspect-square cursor-pointer rounded-full ${isToday ? `${style.todayBg} ring-[1.5px] ring-inset ${style.ring}` : style.bg} flex items-center justify-center transition-colors ${
                suggestedDeepFast ? "ring-1 ring-inset ring-gold/50" : ""
              }`}
            >
              {isDecided ? (
                <span
                  className={`absolute top-1 left-1/2 -translate-x-1/2 whitespace-nowrap font-accent text-[8px] uppercase tracking-wider ${style.text}`}
                >
                  {style.label}
                </span>
              ) : (
                // Only where the moon is *near* this day rather than on it. On the moon date
                // itself the bright glyph is already the mark — the same one the month
                // calendar uses — and a word on top of it is both redundant and, at 44px, a
                // collision. ("Moon" rather than "Suggested" because it is the reason, and
                // because nine characters was half a cell wider than the cell.)
                suggestedDeepFast &&
                !moonHighlight && (
                  <span className="absolute top-1 left-1/2 -translate-x-1/2 whitespace-nowrap font-accent text-[8px] uppercase tracking-wider text-gold">
                    Moon
                  </span>
                )
              )}
              {MoonIcon && moonHighlight && (
                <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  {/* The glyph is a 44px button over a 43.9px cell, so it covers the whole
                      thing and stops the click reaching the cell — which meant a moon day was
                      the one day of the week that could not be made the deep-fast day, the
                      very day this feature exists to propose. On a suggested day the glyph's
                      tap is the cell's own action; elsewhere it still explains the moon date. */}
                  {suggestedDeepFast ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCellBodyClick(date, dayLabel, existingPlan);
                      }}
                      aria-label={`${MOON_HIGHLIGHT_LABELS[moonHighlight]} on ${date} — suggested for this week's deep fast. Choose this day.`}
                      className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                    >
                      <MoonIcon
                        className={`text-gold opacity-80 ${moonHighlight === "ekadashi" ? "h-11 w-11" : "h-9 w-9"}`}
                      />
                    </button>
                  ) : onMoonHighlightClick ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoonHighlightClick(date, moonHighlight);
                      }}
                      aria-label={`${MOON_HIGHLIGHT_LABELS[moonHighlight]} on ${date} — more info`}
                      className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                    >
                      <MoonIcon
                        className={`text-gold opacity-35 ${moonHighlight === "ekadashi" ? "h-11 w-11" : "h-9 w-9"}`}
                      />
                    </button>
                  ) : (
                    <MoonIcon
                      className={`text-gold opacity-35 ${moonHighlight === "ekadashi" ? "h-11 w-11" : "h-9 w-9"}`}
                    />
                  )}
                </span>
              )}
              {existingPlan &&
                (() => {
                  const markerStyle = FAST_MARKER_STYLE[existingPlan.fastType];
                  const FastIcon = markerStyle.Icon;
                  const isRealized = fastLogByPlanId.has(existingPlan.id);
                  const isPast = existingPlan.plannedDate <= (todayISO ?? existingPlan.plannedDate);
                  const isLiveTracking = existingPlan.id === activeFastPlanId;
                  const isLockedHistorical = tier === "free";
                  const ringClass = `${isRealized ? `ring-1 ${markerStyle.ring}` : `border ${markerStyle.dashed}`}${
                    isLockedHistorical ? " opacity-45 grayscale-[0.6]" : ""
                  }`;
                  if (isLiveTracking) {
                    return (
                      <span
                        aria-label={`Fasting in progress — ${existingPlan.fastType} fast on ${existingPlan.plannedDate}`}
                        className={`absolute bottom-1.5 right-1.5 flex h-[18px] w-[18px] animate-pulse items-center justify-center rounded-full bg-obsidian ${ringClass}`}
                      >
                        <FastIcon className={`h-2.5 w-2.5 ${markerStyle.text}`} />
                      </span>
                    );
                  }
                  return (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isPast) onLogActualHours?.(existingPlan);
                        else onEditPlan?.(existingPlan);
                      }}
                      aria-label={`${isRealized ? "Logged" : "Planned"} ${existingPlan.fastType} fast on ${existingPlan.plannedDate}`}
                      className={`group ${markerHitClass("right", false, false)}`}
                    >
                      <span
                        className={`${markerDotClass(false)} ${MARKER_DOT_INTERACTIVE} bg-obsidian group-focus-visible:ring-2 ${ringClass}`}
                      >
                        <FastIcon className={`h-2.5 w-2.5 ${markerStyle.text}`} />
                      </span>
                    </button>
                  );
                })()}
              {!existingPlan &&
                adHocLogByDate.has(date) &&
                (() => {
                  const log = adHocLogByDate.get(date)!;
                  const markerStyle = FAST_MARKER_STYLE[log.fastType];
                  const FastIcon = markerStyle.Icon;
                  return (
                    <span
                      aria-label={`Logged ${log.fastType} fast on ${log.loggedDate}`}
                      className={`absolute bottom-1.5 right-1.5 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-obsidian ring-1 ${markerStyle.ring}`}
                    >
                      <FastIcon className={`h-2.5 w-2.5 ${markerStyle.text}`} />
                    </span>
                  );
                })()}
              {!existingPlan && !adHocLogByDate.has(date) && refeedDays?.[date] && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRefeedDayClick?.(date);
                  }}
                  aria-label={`Refeed day, following a ${refeedDays[date].sourceFastType} fast — tap to learn more`}
                  className={`group ${markerHitClass("right", false, false)}`}
                >
                  <span
                    className={`${markerDotClass(false)} ${MARKER_DOT_INTERACTIVE} bg-surface ring-1 ring-action/60 group-focus-visible:ring-2 group-focus-visible:ring-action`}
                  >
                    <StopIcon className="h-2.5 w-2.5 text-coral/80" />
                  </span>
                </button>
              )}
              {!existingPlan &&
                !adHocLogByDate.has(date) &&
                !refeedDays?.[date] &&
                occupiedDays?.[date] &&
                (() => {
                  // Same rule as the month view — a fast still running at nine shows its own
                  // symbol on that day, dimmed because it is the same fast continuing.
                  const occupied = occupiedDays[date];
                  const style = FAST_MARKER_STYLE[occupied.fastType];
                  const ContinuingIcon = style.Icon;
                  const continues = runsPastMorning(occupied, date);
                  return (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOccupiedDayClick?.(date);
                      }}
                      aria-label={
                        continues
                          ? `${occupied.fastType} fast continuing from ${occupied.startDate}, until ${occupied.endTime} — tap for details`
                          : `${occupied.fastType} fast already running until ${occupied.endTime} — tap to learn more`
                      }
                      className={`group ${markerHitClass("right", true, false)}`}
                    >
                      <span
                        className={`${markerDotClass(false)} ${MARKER_DOT_INTERACTIVE} bg-obsidian ring-1 ${style.ring} group-focus-visible:ring-2 group-focus-visible:ring-ivory${continues ? " opacity-60" : ""}`}
                      >
                        {continues ? (
                          <ContinuingIcon className={`h-2.5 w-2.5 ${style.text}`} />
                        ) : (
                          <StopIcon className={`h-2.5 w-2.5 ${style.text}`} />
                        )}
                      </span>
                    </button>
                  );
                })()}
              {isToday ? (
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full ${style.solidBg} font-body text-sm font-semibold text-ink ring-2 ring-ink/30 ${style.glow}`}
                >
                  {dayNumber}
                </span>
              ) : (
                <span className="font-body text-sm text-ivory">{dayNumber}</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function WeeklyRhythmLegend() {
  const entries: { label: WeeklyDayLabel; descriptor: string }[] = [
    { label: "prep", descriptor: "eat light, the day before" },
    { label: "deep_fasting", descriptor: "your chosen deep-fast day" },
    { label: "rest", descriptor: "nourish, no fasting" },
    { label: "fasting", descriptor: "gentle support days" },
  ];
  return (
    <div className="flex flex-wrap justify-center gap-x-6 gap-y-2">
      {entries.map(({ label, descriptor }) => {
        const style = DAY_STYLES[label];
        return (
          <div key={label} className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-full ${style.solidBg}`} />
            <span className="font-accent text-sm text-silver">
              {style.label} <span className="text-silver/60">· {descriptor}</span>
            </span>
          </div>
        );
      })}
    </div>
  );
}
