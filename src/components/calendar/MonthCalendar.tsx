"use client";

import { useEffect, useMemo, useState } from "react";
import {
  daysBetween,
  eachDate,
  type ISODate,
  type MoonHighlightType,
  type PhaseBlockName,
  type PhaseDayInfo,
  type Tier,
} from "@/lib/calendar";
import type { FastLog, FastPlan, FastType } from "@/lib/calendar/fast-plans";
import {
  moonFastSuggestionFor,
  moonSuggestionName,
  PERIOD_CALENDAR_MOON_RULE,
  type MoonSuggestionRule,
} from "@/lib/calendar/moon-suggestions";
import type { FastOccupiedInfo, RefeedDayInfo } from "@/lib/calendar/refeed";
import { earliestNextStartOn, runsPastMorning } from "@/lib/calendar/refeed";
import {
  MARKER_DOT_INTERACTIVE,
  markerDotClass,
  markerHitClass,
  markerSpanClass,
  stopCellPointer,
} from "./markerHit";
import {
  DryFastIcon,
  PHASE_ICONS,
  PausedMarkerIcon,
  PeriodForecastIcon,
  PeriodStartIcon,
  StopIcon,
  WaterFastIcon,
} from "./PhaseIcons";
import { EkadashiSparkleIcon, FullMoonIcon, NewMoonIcon } from "./MoonIcons";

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

/**
 * How a day cell is painted, by phase.
 *
 * Two colour families rather than four hues. Rise and Radiate are the fast-friendly phases and
 * take the warm pair; Bloom and Rest are the nourishing ones and take the cool pair. Within each
 * family the lighter step is the earlier phase, so the lightness reads as the cycle building.
 *
 * The fills are purpose-made pale colours used at full strength, not a 15% tint of a saturated
 * one. That tint was the real reason four phases could not be told apart: wash #886829, #944e67,
 * #a0552f and #4a6a73 down to 15% and they all arrive at much the same beige.
 *
 * Today is `surface` — hollow rather than filled — which reads as a day waiting to be lived
 * instead of one more colour to learn.
 *
 * `solidBg` does double duty: legend dots, which must differ per phase, and a day-number chip
 * that carries text. Now that it is pale, that text is `ink`, not `obsidian`.
 */
const BLOCK_STYLES: Record<
  PhaseBlockName,
  { bg: string; todayBg: string; border: string; ring: string; text: string; solidBg: string; glow: string }
> = {
  inhale: {
    bg: "bg-day-rise",
    todayBg: "bg-surface",
    border: "border-gold",
    ring: "ring-gold",
    text: "text-gold",
    solidBg: "bg-day-rise",
    glow: "shadow-[0_0_10px_var(--color-gold)]",
  },
  bloom: {
    bg: "bg-day-bloom",
    todayBg: "bg-surface",
    border: "border-sea",
    ring: "ring-sea",
    text: "text-sea",
    solidBg: "bg-day-bloom",
    glow: "shadow-[0_0_10px_var(--color-sea)]",
  },
  radiate: {
    bg: "bg-day-radiate",
    todayBg: "bg-surface",
    border: "border-gold",
    ring: "ring-gold",
    text: "text-gold",
    solidBg: "bg-day-radiate",
    glow: "shadow-[0_0_10px_var(--color-gold)]",
  },
  exhale: {
    bg: "bg-day-rest",
    todayBg: "bg-surface",
    border: "border-sea",
    ring: "ring-sea",
    text: "text-sea",
    solidBg: "bg-day-rest",
    glow: "shadow-[0_0_10px_var(--color-sea)]",
  },
};

/** The four phase names users see: Rise, Bloom, Radiate, Rest — the wording Divya uses in the
 *  protocol and in anything written for clients. The PhaseBlockName keys stay `inhale`/`exhale`
 *  because those are also content keys in the database (`food_inhale`), so only the display name
 *  differs. This is the ONLY place these four words are defined; anything needing them imports
 *  from here rather than keeping a copy — three separate copies are how the calendar and the
 *  instructions ended up naming the same phases differently. */
export const PHASE_LABELS: Record<PhaseBlockName, string> = {
  inhale: "Rise",
  bloom: "Bloom",
  radiate: "Radiate",
  exhale: "Rest",
};

export const FAST_MARKER_STYLE: Record<
  FastType,
  { Icon: (props: React.SVGProps<SVGSVGElement>) => React.JSX.Element; ring: string; text: string; dashed: string }
> = {
  water: { Icon: WaterFastIcon, ring: "ring-sea", text: "text-sea", dashed: "border-dashed border-sea" },
  dry: { Icon: DryFastIcon, ring: "ring-gold", text: "text-gold", dashed: "border-dashed border-gold" },
};

export interface MonthCalendarProps {
  year: number;
  /** 1-12 */
  month: number;
  /** One entry per day of the month, in date order. */
  days: PhaseDayInfo[];
  /** Block of the day immediately before the 1st, so a phase starting on day 1 is still detected. */
  previousBlock?: PhaseBlockName;
  /** The date the user actually logged as their period start — distinct from later predicted cycle-day-1s. */
  periodStartDate?: ISODate;
  /** Needed to project future period dates from periodStartDate; only relevant alongside it. */
  cycleLength?: number;
  todayISO?: string;
  /**
   * Called when the user clicks the *next* forecasted period date to confirm it. Only the
   * immediate next occurrence is clickable — later ones can't be confirmed out of order.
   */
  onLogPeriod?: (date: ISODate) => void;
  /** Called when the user clicks the *confirmed* period date, to correct a mistaken entry. */
  onAdjustPeriod?: (currentDate: ISODate) => void;
  /** Informational overlays (New Moon / Full Moon / Ekadashi) — independent of phase or period state. */
  moonHighlights?: Partial<Record<ISODate, MoonHighlightType>>;
  /** Called when a moon-highlight icon is clicked, to show educational info about that day. */
  onMoonHighlightClick?: (date: ISODate, type: MoonHighlightType) => void;
  /** Which moon days this calendar offers as fast days, and whether the offer lands on the moon
   *  date or the day after it. The period calendar’s rule is the default because it is the one
   *  that has not changed; the moon calendar passes its own. */
  moonSuggestionRule?: MoonSuggestionRule;
  /** True while fasting is paused — swaps the confirmed-period marker's click target/visual to the unpause flow instead of the normal adjust flow. */
  isPaused?: boolean;
  onUnpauseClick?: () => void;
  /** Earlier logged period dates shown as static, non-interactive markers — used by tracks (moon-sync) with no single "current" period to adjust. */
  additionalPeriodDates?: ISODate[];
  /** Planned fasts (Premium planner) — only fasting-possible days (Rise/Radiate) are directly tappable/draggable to plan. */
  fastPlans?: FastPlan[];
  fastLogs?: FastLog[];
  /** Tap or drag-release directly on fasting-possible days with no existing plan — no separate arming step. */
  onPlanFastRange?: (dates: ISODate[]) => void;
  /** Click on an existing plan whose date is still in the future. */
  onEditPlan?: (plan: FastPlan) => void;
  /** Click on an existing plan whose date is today or in the past. */
  onLogActualHours?: (plan: FastPlan) => void;
  /** Called instead of planning, when a fasting-possible day is tapped directly but `onPlanFastRange`
   *  isn't wired (free tier) — shows a locked/upsell affordance rather than silently vanishing. */
  onLockedPlanClick?: (day: PhaseDayInfo) => void;
  /** Days blocked for refeeding after a long fast (see src/lib/calendar/refeed.ts). These days
   *  are excluded from direct tap/drag planning entirely — the stop-icon marker rendered on
   *  them is the only entry point back into planning (via the dry→water exception dialog). */
  refeedDays?: Record<ISODate, RefeedDayInfo>;
  /** Click on a refeed day's stop-icon marker, to explain what refeeding means. */
  onRefeedDayClick?: (date: ISODate) => void;
  /** Days still occupied by an earlier fast's tail — started the day before (or earlier) and
   *  runs into this one (see src/lib/calendar/refeed.ts). Excluded from direct tap/drag
   *  planning like refeed days; a date already in refeedDays (the source fast's own end date)
   *  renders as a refeed marker instead, since that dialog already covers this case. */
  occupiedDays?: Record<ISODate, FastOccupiedInfo>;
  /** Click on an occupied-only day's marker, to explain the fast already running through it. */
  onOccupiedDayClick?: (date: ISODate) => void;
  /** Tapping a day an earlier fast runs into, which still has room for another one later. */
  onPlanAfterOccupied?: (date: ISODate) => void;
  /** The planId of the currently-live tracked fast, if any — its marker renders as a plain
   *  non-interactive indicator (the live timer supersedes manual logging while it's running). */
  activeFastPlanId?: string | null;
  /** Free tier can't create fastPlans at all, so any existing plan marker rendered under free
   *  tier is by definition leftover trial/premium data — dimmed as a reactivation lever
   *  rather than hidden. Ad-hoc logs (no linked plan) are unaffected — those aren't tier-gated. */
  tier: Tier;
}

export function MonthCalendar({
  year,
  month,
  days,
  previousBlock,
  periodStartDate,
  cycleLength,
  todayISO,
  onLogPeriod,
  onAdjustPeriod,
  moonHighlights,
  onMoonHighlightClick,
  moonSuggestionRule = PERIOD_CALENDAR_MOON_RULE,
  isPaused,
  onUnpauseClick,
  additionalPeriodDates,
  fastPlans,
  fastLogs,
  onPlanFastRange,
  onEditPlan,
  onLogActualHours,
  onLockedPlanClick,
  refeedDays,
  onRefeedDayClick,
  occupiedDays,
  onOccupiedDayClick,
  onPlanAfterOccupied,
  activeFastPlanId,
  tier,
}: MonthCalendarProps) {
  const [dragAnchor, setDragAnchor] = useState<ISODate | null>(null);
  const [dragCurrent, setDragCurrent] = useState<ISODate | null>(null);

  const fastPlanByDate = useMemo(() => {
    const map = new Map<ISODate, FastPlan>();
    for (const plan of fastPlans ?? []) map.set(plan.plannedDate, plan);
    return map;
  }, [fastPlans]);

  const fastLogByPlanId = useMemo(() => {
    const map = new Map<string, FastLog>();
    for (const log of fastLogs ?? []) if (log.planId) map.set(log.planId, log);
    return map;
  }, [fastLogs]);

  // Ad-hoc fasts (no prior plan — e.g. a free-tier live fast) have no plan to key off, so
  // they're rendered by the date they were logged on instead.
  const adHocLogByDate = useMemo(() => {
    const map = new Map<ISODate, FastLog>();
    for (const log of fastLogs ?? []) if (!log.planId) map.set(log.loggedDate, log);
    return map;
  }, [fastLogs]);

  const previewDates = useMemo(() => {
    if (!dragAnchor || !dragCurrent) return new Set<ISODate>();
    const [start, end] =
      daysBetween(dragAnchor, dragCurrent) < 0 ? [dragCurrent, dragAnchor] : [dragAnchor, dragCurrent];
    return new Set(eachDate(start, end));
  }, [dragAnchor, dragCurrent]);

  useEffect(() => {
    if (!dragAnchor) return;
    function handlePointerUp() {
      if (dragAnchor && dragCurrent && onPlanFastRange) {
        const [start, end] =
          daysBetween(dragAnchor, dragCurrent) < 0 ? [dragCurrent, dragAnchor] : [dragAnchor, dragCurrent];
        const range = eachDate(start, end).filter((d) => !fastPlanByDate.has(d));
        if (range.length > 0) onPlanFastRange(range);
      }
      setDragAnchor(null);
      setDragCurrent(null);
    }
    window.addEventListener("pointerup", handlePointerUp);
    return () => window.removeEventListener("pointerup", handlePointerUp);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dragAnchor, dragCurrent]);

  const firstOfMonth = new Date(Date.UTC(year, month - 1, 1));
  const jsWeekday = firstOfMonth.getUTCDay(); // 0 = Sunday
  const leadingBlanks = jsWeekday === 0 ? 6 : jsWeekday - 1; // ISO week starts Monday

  const cells: (PhaseDayInfo | null)[] = [...Array(leadingBlanks).fill(null), ...days];
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <div className="w-full max-w-xl">
      <div className="mb-3 grid grid-cols-7 gap-1.5">
        {WEEKDAY_LABELS.map((label) => (
          <div
            key={label}
            className="text-center font-accent text-xs uppercase tracking-wider text-silver"
          >
            {label}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((day, i) => {
          if (!day) return <div key={`blank-${i}`} />;

          const style = BLOCK_STYLES[day.block];
          const isToday = day.date === todayISO;
          const dayNumber = Number(day.date.slice(8, 10));
          const priorBlock = days[i - leadingBlanks - 1]?.block ?? previousBlock;
          const isBlockStart = priorBlock !== undefined && priorBlock !== day.block;
          const isPeriodStart = day.date === periodStartDate;
          const daysSincePeriodStart = periodStartDate ? daysBetween(periodStartDate, day.date) : 0;
          const isForecastedPeriodStart =
            !isPeriodStart &&
            !!periodStartDate &&
            !!cycleLength &&
            daysSincePeriodStart > 0 &&
            daysSincePeriodStart % cycleLength === 0;
          const isNextForecastedPeriodStart = isForecastedPeriodStart && daysSincePeriodStart === cycleLength;
          const Icon = PHASE_ICONS[day.block];
          const moonHighlight = moonHighlights?.[day.date];
          const MoonIcon = moonHighlight ? MOON_HIGHLIGHT_ICONS[moonHighlight] : null;

          const existingPlan = fastPlanByDate.get(day.date);
          const refeedInfo = !existingPlan ? refeedDays?.[day.date] : undefined;
          // A date already in refeedDays is the source fast's own end date — that dialog
          // already explains the fast's tail precisely, so occupied-only rendering is reserved
          // for dates that aren't also a refeed day (e.g. a fast under the refeed threshold
          // that simply crosses midnight).
          const occupiedInfo = !existingPlan && !refeedInfo ? occupiedDays?.[day.date] : undefined;
          // A day is directly tappable/draggable to plan a fast the moment it's fasting-possible
          // and has no existing plan — no separate "arm this block first" step. Premium users get
          // the real drag-select flow; free-tier users get the upsell on the very first tap, which
          // is more discoverable than the old badge-only entry point, not less. Refeed and
          // occupied days are excluded outright — the stop-icon marker is the only way back in
          // (via the dry→water exception dialog, refeed days only).
          // A day an earlier fast ends on still has its evening free. It cannot join a drag
          // range — the hours before the previous fast finished are not available — so it gets
          // a plain tap of its own.
          const planAfterFrom =
            occupiedInfo && onPlanAfterOccupied
              ? earliestNextStartOn(occupiedInfo, day.date)
              : null;
          const isPremiumPlannable =
            day.fastingPossible && !existingPlan && !refeedInfo && !occupiedInfo && !!onPlanFastRange;
          const isLockedPlannable =
            day.fastingPossible &&
            !existingPlan &&
            !refeedInfo &&
            !occupiedInfo &&
            !onPlanFastRange &&
            !!onLockedPlanClick;
          const isInteractiveCell = isPremiumPlannable || isLockedPlannable || !!planAfterFrom;
          const isPreviewCell = isPremiumPlannable && previewDates.has(day.date);
          const adHocLog = !existingPlan ? adHocLogByDate.get(day.date) : undefined;
          // Both bottom corners can carry their own button on the same day — a forecasted
          // period start under a refeed day, say. Where they do, each tap target takes half
          // the cell rather than all of it, so neither one covers the other.
          const periodLeftButton =
            (isPeriodStart && ((isPaused && !!onUnpauseClick) || !!onAdjustPeriod)) ||
            (isForecastedPeriodStart && isNextForecastedPeriodStart && !!onLogPeriod);
          const planRightButton = existingPlan
            ? existingPlan.id !== activeFastPlanId
            : !adHocLog && (!!refeedInfo || !!occupiedInfo);
          const splitBottom = periodLeftButton && planRightButton;
          // Overlap is about what is drawn, so this counts decorative markers too — a
          // plain period dot under a refeed dot collides just as badly as two buttons.
          const hasLeftMarker =
            isPeriodStart || !!additionalPeriodDates?.includes(day.date) || isForecastedPeriodStart;
          const hasRightMarker = !!existingPlan || !!adHocLog || !!refeedInfo || !!occupiedInfo;
          const crowdedBottom = hasLeftMarker && hasRightMarker;

          // A day the moon offers as a fast day: the rule says so, it falls on a fast-friendly
          // day, and nothing already speaks for that day. Depending on the calendar’s rule the
          // moon date behind it is this day or the one before it — the moon calendar puts the
          // fast on the day *after* each moon, so a suggested cell there carries no glyph at all.
          //
          // Where it is suggested, the tap belongs to planning. The moon glyph is a 44px button
          // over a 43.9px cell, so it covers the whole thing — a tap on such a day was firing
          // onMoonHighlightClick *and* starting a plan drag, opening two dialogs on top of each
          // other. Geometry cannot separate them in a cell this size, so intent does: on a day
          // being offered as a fast day the glyph stops being a button and the cell plans, with
          // the plan dialog naming the moon date; everywhere else the glyph keeps its info tap,
          // because there is nothing else that day wants to do.
          const suggestedMoonFast = moonFastSuggestionFor(
            day.date,
            moonHighlights,
            moonSuggestionRule,
            day.fastingPossible,
            !!existingPlan || !!adHocLog || !!refeedInfo || !!occupiedInfo,
          );
          // Not simply "stop being a button": the glyph changes what its button does. Dropping
          // it would have left a suggested day with nothing focusable on it at all, so the one
          // tappable thing on the cell is the suggestion itself, reachable by keyboard and
          // named for what it offers.
          const planSuggestedMoonFast = !suggestedMoonFast
            ? null
            : isPremiumPlannable
              ? () => onPlanFastRange?.([day.date])
              : isLockedPlannable
                ? () => onLockedPlanClick?.(day)
                : null;

          return (
            <div
              key={day.date}
              onPointerDown={
                isPremiumPlannable
                  ? () => {
                      setDragAnchor(day.date);
                      setDragCurrent(day.date);
                    }
                  : isLockedPlannable
                    ? () => onLockedPlanClick?.(day)
                    : undefined
              }
              onPointerEnter={isPremiumPlannable && dragAnchor ? () => setDragCurrent(day.date) : undefined}
              onClick={planAfterFrom ? () => onPlanAfterOccupied?.(day.date) : undefined}
              style={isInteractiveCell ? { touchAction: "none" } : undefined}
              /* Circles, not rounded squares. The markers keep their corner positions and now
                 straddle the rim, which reads as a badge pinned to the day rather than as
                 something tucked into a box — and the geometry in markerHit.ts, measured
                 against a real phone, survives untouched.

                 The phase border goes: a 2px top border on a circle is drawn as a crescent,
                 not a line. Today keeps an outline, as an inset ring that follows the shape. */
              className={`relative aspect-square rounded-full ${isToday ? `${style.todayBg} ring-[1.5px] ring-inset ${style.ring}` : style.bg} flex items-center justify-center transition-colors ${
                isInteractiveCell ? "cursor-pointer select-none" : ""
              } ${isPreviewCell ? "outline outline-2 outline-ivory/60" : ""} ${planSuggestedMoonFast && !isPreviewCell ? "ring-1 ring-inset ring-gold/50" : ""}`}
            >
              {/* Top left, where a western reader looks first: this marks the day a phase
                  begins, which is the one thing on the cell that explains the days after it.
                  The other corners are taken — period bottom left, fast bottom right. */}
              {isBlockStart && (
                <span
                  className={`absolute -top-1.5 -left-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-obsidian ring-1 ${style.border}`}
                >
                  <Icon className={`h-4 w-4 ${style.text}`} strokeWidth={2} />
                </span>
              )}
              {MoonIcon && moonHighlight && (
                <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  {planSuggestedMoonFast ? (
                    <button
                      type="button"
                      onPointerDown={stopCellPointer}
                      onClick={(e) => {
                        e.stopPropagation();
                        planSuggestedMoonFast();
                      }}
                      aria-label={`${moonSuggestionName(suggestedMoonFast!)} — a suggested fast day on ${day.date}. Plan a fast.`}
                      className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                    >
                      {/* Brighter where the day is being offered, so "the moon is here" and
                          "the moon is here and today suits it" are not the same mark. */}
                      <MoonIcon
                        className={`text-gold opacity-80 ${moonHighlight === "ekadashi" ? "h-11 w-11" : "h-9 w-9"}`}
                      />
                    </button>
                  ) : onMoonHighlightClick ? (
                    <button
                      type="button"
                      onClick={() => onMoonHighlightClick(day.date, moonHighlight)}
                      aria-label={`${MOON_HIGHLIGHT_LABELS[moonHighlight]} on ${day.date} — more info`}
                      className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                    >
                      <MoonIcon
                        className={`text-gold opacity-35 ${moonHighlight === "ekadashi" ? "h-11 w-11" : "h-9 w-9"}`}
                      />
                    </button>
                  ) : (
                    <MoonIcon
                      className={`text-gold ${suggestedMoonFast ? "opacity-80" : "opacity-35"} ${moonHighlight === "ekadashi" ? "h-11 w-11" : "h-9 w-9"}`}
                    />
                  )}
                </span>
              )}
              {/* The moon calendar offers the day *after* each moon, and that day has no glyph of
                  its own to hang the offer on — the cell’s gold ring is the whole visual there. So
                  the offer gets a focusable target of its own, for the same reason the glyph
                  becomes one above: without it a suggested day would have nothing on it reachable
                  by keyboard, and nothing naming what it is offering.

                  A cell can never need both. Ekadashi falls on tithi 11 and 26, the day after the
                  Full Moon on 16 and the day after the New Moon on 1 — a glyph day and a
                  day-after day cannot coincide, so this and the glyph button never compete for
                  the same 44px. */}
              {planSuggestedMoonFast && !MoonIcon && (
                <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <button
                    type="button"
                    onPointerDown={stopCellPointer}
                    onClick={(e) => {
                      e.stopPropagation();
                      planSuggestedMoonFast();
                    }}
                    aria-label={`${moonSuggestionName(suggestedMoonFast!)} — a suggested fast day on ${day.date}. Plan a fast.`}
                    className="pointer-events-auto h-11 w-11 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                  />
                </span>
              )}
              {isPeriodStart &&
                (isPaused && onUnpauseClick ? (
                  <button
                    type="button"
                    onPointerDown={stopCellPointer}
                    onClick={(e) => {
                      e.stopPropagation();
                      onUnpauseClick();
                    }}
                    aria-label="Fasting is paused — tap to unpause"
                    className={`group ${markerHitClass("left", splitBottom, crowdedBottom)}`}
                  >
                    <span
                      className={`${markerDotClass(crowdedBottom)} ${MARKER_DOT_INTERACTIVE} bg-obsidian ring-1 ring-silver group-focus-visible:ring-2 group-focus-visible:ring-silver`}
                    >
                      <PausedMarkerIcon className="h-2.5 w-2.5 text-silver" />
                    </span>
                  </button>
                ) : onAdjustPeriod ? (
                  <button
                    type="button"
                    onPointerDown={stopCellPointer}
                    onClick={(e) => {
                      e.stopPropagation();
                      onAdjustPeriod(day.date);
                    }}
                    aria-label={`Adjust logged period start (currently ${day.date})`}
                    className={`group ${markerHitClass("left", splitBottom, crowdedBottom)}`}
                  >
                    <span
                      className={`${markerDotClass(crowdedBottom)} ${MARKER_DOT_INTERACTIVE} bg-obsidian ring-1 ring-period group-focus-visible:ring-2 group-focus-visible:ring-period`}
                    >
                      <PeriodStartIcon className="h-2.5 w-2.5 text-period" />
                    </span>
                  </button>
                ) : (
                  <span className={`${markerSpanClass("left", crowdedBottom)} ${markerDotClass(crowdedBottom)} bg-obsidian ring-1 ring-period`}>
                    <PeriodStartIcon className="h-2.5 w-2.5 text-period" />
                  </span>
                ))}
              {!isPeriodStart && additionalPeriodDates?.includes(day.date) && (
                <span className={`${markerSpanClass("left", crowdedBottom)} ${markerDotClass(crowdedBottom)} bg-obsidian ring-1 ring-period/50`}>
                  <PeriodStartIcon className="h-2.5 w-2.5 text-period/50" />
                </span>
              )}
              {isForecastedPeriodStart && isNextForecastedPeriodStart && onLogPeriod ? (
                <button
                  type="button"
                  onPointerDown={stopCellPointer}
                  onClick={(e) => {
                    e.stopPropagation();
                    onLogPeriod(day.date);
                  }}
                  aria-label={`Confirm period start on or before ${day.date}`}
                  className={`group ${markerHitClass("left", splitBottom, crowdedBottom)}`}
                >
                  <span
                    className={`${markerDotClass(crowdedBottom)} ${MARKER_DOT_INTERACTIVE} border border-dashed border-period bg-obsidian group-focus-visible:ring-2 group-focus-visible:ring-period`}
                  >
                    <PeriodForecastIcon className="h-2.5 w-2.5 text-period" strokeWidth={2} />
                  </span>
                </button>
              ) : (
                isForecastedPeriodStart && (
                  <span className={`${markerSpanClass("left", crowdedBottom)} ${markerDotClass(crowdedBottom)} border border-dashed border-period bg-obsidian`}>
                    <PeriodForecastIcon className="h-2.5 w-2.5 text-period" strokeWidth={2} />
                  </span>
                )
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
                        className={`${markerSpanClass("right", crowdedBottom)} ${markerDotClass(crowdedBottom)} animate-pulse bg-obsidian ${ringClass}`}
                      >
                        <FastIcon className={`h-2.5 w-2.5 ${markerStyle.text}`} />
                      </span>
                    );
                  }
                  return (
                    <button
                      type="button"
                      onPointerDown={stopCellPointer}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isPast) onLogActualHours?.(existingPlan);
                        else onEditPlan?.(existingPlan);
                      }}
                      aria-label={`${isRealized ? "Logged" : "Planned"} ${existingPlan.fastType} fast on ${existingPlan.plannedDate}`}
                      className={`group ${markerHitClass("right", splitBottom, crowdedBottom)}`}
                    >
                      <span
                        className={`${markerDotClass(crowdedBottom)} ${MARKER_DOT_INTERACTIVE} bg-obsidian group-focus-visible:ring-2 ${ringClass}`}
                      >
                        <FastIcon className={`h-2.5 w-2.5 ${markerStyle.text}`} />
                      </span>
                    </button>
                  );
                })()}
              {adHocLog &&
                (() => {
                  const markerStyle = FAST_MARKER_STYLE[adHocLog.fastType];
                  const FastIcon = markerStyle.Icon;
                  return (
                    <span
                      aria-label={`Logged ${adHocLog.fastType} fast on ${adHocLog.loggedDate}`}
                      className={`${markerSpanClass("right", crowdedBottom)} ${markerDotClass(crowdedBottom)} bg-obsidian ring-1 ${markerStyle.ring}`}
                    >
                      <FastIcon className={`h-2.5 w-2.5 ${markerStyle.text}`} />
                    </span>
                  );
                })()}
              {!existingPlan && !adHocLog && refeedInfo && (
                <button
                  type="button"
                  onPointerDown={stopCellPointer}
                  onClick={(e) => {
                    e.stopPropagation();
                    onRefeedDayClick?.(day.date);
                  }}
                  aria-label={`Refeed day, following a ${refeedInfo.sourceFastType} fast — tap to learn more`}
                  className={`group ${markerHitClass("right", splitBottom, crowdedBottom)}`}
                >
                  <span
                    className={`${markerDotClass(crowdedBottom)} ${MARKER_DOT_INTERACTIVE} bg-surface ring-1 ring-action/60 group-focus-visible:ring-2 group-focus-visible:ring-action`}
                  >
                    <StopIcon className="h-2.5 w-2.5 text-coral/80" />
                  </span>
                </button>
              )}
              {!existingPlan &&
                !adHocLog &&
                !refeedInfo &&
                occupiedInfo &&
                (() => {
                  // A fast still running at nine in the morning is a fasting day for whoever is
                  // living it, so it carries the fast's own symbol rather than only a blocked-out
                  // marker. Dimmed, because it is the same fast continuing and not a second one
                  // starting — two identical icons would read as two fasts.
                  const style = FAST_MARKER_STYLE[occupiedInfo.fastType];
                  const ContinuingIcon = style.Icon;
                  const continues = runsPastMorning(occupiedInfo, day.date);
                  return (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOccupiedDayClick?.(day.date);
                      }}
                      aria-label={
                        continues
                          ? `${occupiedInfo.fastType} fast continuing from ${occupiedInfo.startDate}, until ${occupiedInfo.endTime} — tap for details`
                          : `${occupiedInfo.fastType} fast already running until ${occupiedInfo.endTime} — tap to learn more`
                      }
                      className={`group ${markerHitClass("right", true, crowdedBottom)}`}
                    >
                      <span
                        className={`${markerDotClass(crowdedBottom)} ${MARKER_DOT_INTERACTIVE} bg-obsidian ring-1 ${style.ring} group-focus-visible:ring-2 group-focus-visible:ring-ivory${continues ? " opacity-60" : ""}`}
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
              <span className={`font-body text-sm ${isToday ? "font-semibold" : ""} text-ivory`}>
                {dayNumber}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function PhaseLegend() {
  const entries: { block: PhaseBlockName; fastingPossible: boolean }[] = [
    { block: "inhale", fastingPossible: true },
    { block: "bloom", fastingPossible: false },
    { block: "radiate", fastingPossible: true },
    { block: "exhale", fastingPossible: false },
  ];

  return (
    <div className="flex flex-wrap justify-center gap-x-6 gap-y-2">
      {entries.map(({ block, fastingPossible }) => {
        const style = BLOCK_STYLES[block];
        const descriptor = fastingPossible ? "fast-friendly" : "nourish";
        return (
          <div key={block} className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-full ${style.solidBg}`} />
            <span className="font-accent text-sm text-silver">
              {PHASE_LABELS[block]} <span className="text-silver/60">· {descriptor}</span>
            </span>
          </div>
        );
      })}
    </div>
  );
}
