"use client";

import { useMemo, useState } from "react";
import {
  addDays,
  daysInMonth,
  getPhaseDayInfo,
  toISODate,
  type ISODate,
  type MoonAnchors,
  type MoonHighlightType,
  type Tier,
  type YearMonth,
} from "@/lib/calendar";
import type { FastLog, FastPlan, FastType } from "@/lib/calendar/fast-plans";
import {
  computeFastOccupiedDays,
  computeRefeedDays,
  earliestNextStartOn,
  type FastOccupiedInfo,
  type RefeedDayInfo,
} from "@/lib/calendar/refeed";
import { useFastPlanCrud } from "@/lib/calendar/use-fast-plan-crud";
import {
  hasSettledIntoMoonRhythm,
  moonCalendarMoonRule,
  moonFastSuggestionFor,
  moonSuggestionNote,
} from "@/lib/calendar/moon-suggestions";
import { FastContinuationDialog, LogActualHoursDialog, PlanFastDialog, RefeedInfoDialog } from "./FastPlanDialogs";
import { MarkerLegend } from "./CalendarLegend";
import { MonthCalendar, PhaseLegend, PHASE_LABELS } from "./MonthCalendar";
import { MoonHighlightDialog } from "./MoonHighlightDialog";
import { MoonSyncInstructions } from "./MoonSyncInstructions";
import { DateEntryDialog } from "./PeriodLogDialogs";
import { PhaseFoodTipPanel } from "./PhaseFoodTipPanel";
import { PremiumUpsellDialog } from "./PremiumUpsellDialog";

export interface MoonSyncCalendarViewProps {
  viewedMonth: YearMonth;
  todayISO?: ISODate;
  moonHighlights: Partial<Record<ISODate, MoonHighlightType>>;
  /** Real New and Full Moon dates from the ephemeris, padded back before the month. Day 1 of
   *  the moon cycle is a New Moon and the halves turn on a Full Moon; see getMoonSyncDayInfo
   *  for what happens without them. */
  moonAnchors: MoonAnchors;
  /** The day this rhythm began, for the coach’s three-month settling gate: until it has
   *  passed, Ekadashi is a light-eating day rather than a fast day. Null where we have no
   *  record of it, which the gate reads as “not yet”. */
  moonTrackStartedOn?: ISODate | null;
  /** Owned by CalendarTrackManager so it survives a track switch and feeds regularity detection. */
  periodHistory: ISODate[];
  onPeriodHistoryChange: (history: ISODate[]) => void;
  isPaused: boolean;
  onUnpauseClick: () => void;
  /** Premium fasting planner — owned by CalendarTrackManager so it survives a track switch. */
  fastPlans: FastPlan[];
  fastLogs: FastLog[];
  onFastPlansChange: (plans: FastPlan[]) => void;
  onFastLogsChange: (logs: FastLog[]) => void;
  tier: Tier;
  /** The planId of the currently-live tracked fast, if any. */
  activeFastPlanId: string | null;
  userId: string | null;
  onSyncError: (message: string) => void;
  /** Onboarding's "have you tried dry fasting?" answer, and the way to record it here instead.
   *  Together they are the Air-fast ladder's escape hatch — see nextAirFastStep. */
  dryFastingExperience?: boolean | null;
  onConfirmDryFastingExperience?: () => void;
  /** Admin-editable guidance copy — see CalendarTrackManagerProps for the full key list. */
  content: Record<string, string>;
}

function todayAsISODate(): ISODate {
  return new Date().toISOString().slice(0, 10);
}

type DialogState =
  | { step: "none" }
  | { step: "log" }
  | { step: "adjust" }
  | {
      step: "planFast";
      dates: ISODate[];
      blockLabel: string;
      existingPlan?: FastPlan;
      initialFastType?: FastType;
      minStartTime?: string;
      bodyOverride?: string;
      moonNote?: string;
    }
  | { step: "logActual"; plan: FastPlan; existingLog?: FastLog }
  | { step: "refeedInfo"; date: ISODate; info: RefeedDayInfo }
  | { step: "occupiedInfo"; date: ISODate; info: FastOccupiedInfo }
  | { step: "chooseOutsideDate" }
  | { step: "upsell"; message: string };

/**
 * Protocol 2 (moon-sync / moon-sync-bridging / gentle-starter tracks). Same four-block
 * structure and colours as Protocol 1, anchored to the most recent New Moon instead of a
 * logged period. Unlike Protocol 1, periods here can't be forecasted (that's exactly why
 * this track exists), so logging is a plain "log period start" action rather than
 * confirming a predicted date, and there's no deviation dialog.
 */
export function MoonSyncCalendarView({
  viewedMonth,
  todayISO,
  moonTrackStartedOn,
  moonHighlights,
  moonAnchors,
  periodHistory,
  onPeriodHistoryChange,
  isPaused,
  onUnpauseClick,
  fastPlans,
  fastLogs,
  onFastPlansChange,
  onFastLogsChange,
  tier,
  activeFastPlanId,
  userId,
  onSyncError,
  content,
  dryFastingExperience,
  onConfirmDryFastingExperience,
}: MoonSyncCalendarViewProps) {
  const [moonInfo, setMoonInfo] = useState<{ date: ISODate; type: MoonHighlightType } | null>(null);
  const [dialog, setDialog] = useState<DialogState>({ step: "none" });
  const { confirmPlan, removePlan, confirmLog, removeLog } = useFastPlanCrud({
    userId,
    fastPlans,
    fastLogs,
    onFastPlansChange,
    onFastLogsChange,
    onError: onSyncError,
  });

  const periodStartDate = periodHistory[periodHistory.length - 1] as ISODate | undefined;
  const additionalPeriodDates = periodHistory.slice(0, -1);

  const days = Array.from({ length: daysInMonth(viewedMonth) }, (_, i) =>
    getPhaseDayInfo(toISODate(viewedMonth, i + 1), "moon_sync", undefined, moonAnchors),
  );

  const dayBeforeMonth = addDays(toISODate(viewedMonth, 1), -1);
  const previousBlock = getPhaseDayInfo(dayBeforeMonth, "moon_sync", undefined, moonAnchors).block;

  const refeedDays = useMemo(() => computeRefeedDays(fastPlans, fastLogs), [fastPlans, fastLogs]);
  const occupiedDays = useMemo(() => computeFastOccupiedDays(fastPlans, fastLogs), [fastPlans, fastLogs]);

  const todayBlock = todayISO ? days.find((d) => d.date === todayISO)?.block : undefined;

  // This calendar puts the fast on the day *after* each moon, and keeps Ekadashi as a
  // light-eating day until the body has settled into the rhythm. The period calendar is
  // deliberately left alone; see MoonSuggestionRule.
  const moonRule = useMemo(
    () => moonCalendarMoonRule(hasSettledIntoMoonRhythm(moonTrackStartedOn, todayISO ?? todayAsISODate())),
    [moonTrackStartedOn, todayISO],
  );

  function handleConfirmLog(date: ISODate) {
    onPeriodHistoryChange([...periodHistory, date]);
    setDialog({ step: "none" });
  }

  function handleConfirmAdjust(date: ISODate) {
    onPeriodHistoryChange([...periodHistory.slice(0, -1), date]);
    setDialog({ step: "none" });
  }

  function handlePlanFastRange(dates: ISODate[]) {
    const day = days.find((d) => d.date === dates[0]);
    // Only ever for a single day. A drag range is somebody choosing days for themselves, and
    // the note explains an offer that was made to them.
    // Not "already spoken for" by definition: this day is being planned right now.
    const suggestion =
      dates.length === 1
        ? moonFastSuggestionFor(dates[0], moonHighlights, moonRule, !!day?.fastingPossible, false)
        : null;
    const moonNote = suggestion ? moonSuggestionNote(suggestion) : undefined;
    setDialog({
      step: "planFast",
      dates,
      blockLabel: day?.block ? PHASE_LABELS[day.block] : "",
      moonNote,
    });
  }

  function handleEditPlan(plan: FastPlan) {
    const block = days.find((d) => d.date === plan.plannedDate)?.block;
    setDialog({
      step: "planFast",
      dates: [plan.plannedDate],
      blockLabel: block ? PHASE_LABELS[block] : "",
      existingPlan: plan,
    });
  }

  function handleLogActualHours(plan: FastPlan) {
    setDialog({ step: "logActual", plan, existingLog: fastLogs.find((l) => l.planId === plan.id) });
  }

  function handleLockedHistoricalClick(plan: FastPlan) {
    setDialog({
      step: "upsell",
      message: `This ${plan.fastType} fast is from your premium trial — resubscribe to keep tracking ahead.`,
    });
  }

  function handleRefeedDayClick(date: ISODate) {
    const info = refeedDays[date];
    if (info) setDialog({ step: "refeedInfo", date, info });
  }

  function handlePlanWaterFastException(date: ISODate) {
    const info = refeedDays[date];
    const block = days.find((d) => d.date === date)?.block;
    setDialog({
      step: "planFast",
      dates: [date],
      blockLabel: block ? PHASE_LABELS[block] : "",
      initialFastType: "water",
      minStartTime: info && info.sourceFastEndDate === date ? info.sourceFastEndTime : undefined,
    });
  }

  function handleOccupiedDayClick(date: ISODate) {
    const info = occupiedDays[date];
    if (info) setDialog({ step: "occupiedInfo", date, info });
  }

  /** Same as the month view: a day an earlier fast runs into can still start a later one. */
  function handlePlanAfterOccupied(date: ISODate) {
    const info = occupiedDays[date];
    const earliest = info ? earliestNextStartOn(info, date) : null;
    if (!earliest) return;
    setDialog({ step: "planFast", dates: [date], blockLabel: "", minStartTime: earliest });
  }

  function handleAdjustOriginalFast(planId: string) {
    const plan = fastPlans.find((p) => p.id === planId);
    if (plan) handleEditPlan(plan);
  }

  function handleOpenOutsideRhythm() {
    if (tier !== "premium") {
      setDialog({ step: "upsell", message: "Planning fasting days ahead is a Premium feature." });
      return;
    }
    setDialog({ step: "chooseOutsideDate" });
  }

  // Routes a manually-picked date through the same checks a calendar tap would've hit —
  // an existing plan is edited rather than duplicated, and refeed/occupied days still explain
  // themselves rather than silently allowing a conflicting plan.
  function handleOutsideDateChosen(date: ISODate) {
    const existingPlan = fastPlans.find((p) => p.plannedDate === date);
    if (existingPlan) {
      handleEditPlan(existingPlan);
      return;
    }
    const refeedInfo = refeedDays[date];
    if (refeedInfo) {
      setDialog({ step: "refeedInfo", date, info: refeedInfo });
      return;
    }
    const occupiedInfo = occupiedDays[date];
    if (occupiedInfo) {
      setDialog({ step: "occupiedInfo", date, info: occupiedInfo });
      return;
    }
    setDialog({
      step: "planFast",
      dates: [date],
      blockLabel: "",
      bodyOverride:
        "This day sits outside your usual fasting-supportive windows — your choice to fast here anyway.",
    });
  }

  /** `dates` comes back from the dialog rather than being taken from `dialog.dates`, because
   *  the dialog can move the fast to another day before it is saved. */
  function handleConfirmPlan(fastType: FastType, plannedHours: number, startTime: string, dates: ISODate[]) {
    if (dialog.step !== "planFast") return;
    confirmPlan({ dates, existingPlan: dialog.existingPlan, fastType, plannedHours, startTime });
    setDialog({ step: "none" });
  }

  function handleRemovePlan() {
    if (dialog.step !== "planFast" || !dialog.existingPlan) return;
    removePlan(dialog.existingPlan.id);
    setDialog({ step: "none" });
  }

  function handleConfirmLogHours(actualMinutes: number) {
    if (dialog.step !== "logActual") return;
    confirmLog({ plan: dialog.plan, existingLog: dialog.existingLog, actualMinutes });
    setDialog({ step: "none" });
  }

  function handleRemoveLog() {
    if (dialog.step !== "logActual" || !dialog.existingLog) return;
    removeLog(dialog.existingLog.id);
    setDialog({ step: "none" });
  }

  function handleDeletePlanFromLog() {
    if (dialog.step !== "logActual") return;
    removePlan(dialog.plan.id);
    setDialog({ step: "none" });
  }

  return (
    <>
      <MoonSyncInstructions />

      <MonthCalendar
        year={viewedMonth.year}
        month={viewedMonth.month}
        days={days}
        previousBlock={previousBlock}
        periodStartDate={periodStartDate}
        todayISO={todayISO}
        onAdjustPeriod={periodStartDate ? () => setDialog({ step: "adjust" }) : undefined}
        moonHighlights={moonHighlights}
        moonSuggestionRule={moonRule}
        onMoonHighlightClick={(date, type) => setMoonInfo({ date, type })}
        isPaused={isPaused}
        onUnpauseClick={onUnpauseClick}
        additionalPeriodDates={additionalPeriodDates}
        fastPlans={fastPlans}
        fastLogs={fastLogs}
        onPlanFastRange={tier === "premium" ? handlePlanFastRange : undefined}
        onEditPlan={tier === "premium" ? handleEditPlan : handleLockedHistoricalClick}
        onLogActualHours={tier === "premium" ? handleLogActualHours : handleLockedHistoricalClick}
        onLockedPlanClick={
          tier === "free"
            ? () => setDialog({ step: "upsell", message: "Planning fasting days ahead is a Premium feature." })
            : undefined
        }
        refeedDays={refeedDays}
        onRefeedDayClick={handleRefeedDayClick}
        occupiedDays={occupiedDays}
        onOccupiedDayClick={handleOccupiedDayClick}
        onPlanAfterOccupied={tier === "premium" ? handlePlanAfterOccupied : undefined}
        activeFastPlanId={activeFastPlanId}
        tier={tier}
      />

      <button
        type="button"
        onClick={() => setDialog({ step: "log" })}
        className="rounded-full border border-ivory/20 px-4 py-2 font-accent text-sm text-ivory transition-colors hover:bg-ivory/10"
      >
        Log period start
      </button>

      <PhaseLegend />
      <MarkerLegend />

      <button
        type="button"
        onClick={handleOpenOutsideRhythm}
        className="font-accent text-xs text-silver hover:text-ivory hover:underline"
      >
        Plan a fast outside my rhythm
      </button>

      {todayBlock && <PhaseFoodTipPanel block={todayBlock} tip={content[`food_${todayBlock}`]} />}

      {dialog.step === "log" && (
        <DateEntryDialog
          title="Log period start"
          description="Record the first day of a period — this month's or an earlier one you missed. Irregular cycles can't be forecasted, so pick any date up to today."
          initialDate={todayAsISODate()}
          // Deliberately not gated to "after the last logged period" — that would make this
          // button unable to backfill a missed month while browsing an earlier month via
          // MonthNav, which is exactly when someone reaches for it. handlePeriodHistoryChange
          // sorts on every write, so an out-of-order historic date still lands correctly.
          min={`${new Date().getUTCFullYear()}-01-01`}
          max={todayAsISODate()}
          confirmLabel="Confirm period start"
          onConfirm={handleConfirmLog}
          onCancel={() => setDialog({ step: "none" })}
        />
      )}

      {dialog.step === "adjust" && periodStartDate && (
        <DateEntryDialog
          title="Adjust period start"
          description="Clicked the wrong day? Correct the logged date below."
          initialDate={periodStartDate}
          max={todayAsISODate()}
          confirmLabel="Save correction"
          onConfirm={handleConfirmAdjust}
          onCancel={() => setDialog({ step: "none" })}
        />
      )}

      {dialog.step === "chooseOutsideDate" && (
        <DateEntryDialog
          title="Plan a fast outside my rhythm"
          description="Pick any date — even outside your usual fasting-supportive days."
          initialDate={todayISO ?? todayAsISODate()}
          min={addDays(todayISO ?? todayAsISODate(), -365)}
          max={addDays(todayISO ?? todayAsISODate(), 365)}
          confirmLabel="Next"
          onConfirm={handleOutsideDateChosen}
          onCancel={() => setDialog({ step: "none" })}
        />
      )}

      {dialog.step === "planFast" && (
        <PlanFastDialog
          dates={dialog.dates}
          blockLabel={dialog.blockLabel}
          existingPlan={dialog.existingPlan}
          initialFastType={dialog.initialFastType}
          minStartTime={dialog.minStartTime}
          bodyOverride={dialog.bodyOverride}
          moonNote={dialog.moonNote}
          durationTip={content["education_duration"]}
          fastLogs={fastLogs}
          dryFastingExperience={dryFastingExperience}
          onConfirmExperienced={onConfirmDryFastingExperience}
          onConfirm={handleConfirmPlan}
          onRemove={dialog.existingPlan ? handleRemovePlan : undefined}
          onCancel={() => setDialog({ step: "none" })}
        />
      )}

      {dialog.step === "refeedInfo" && (
        <RefeedInfoDialog
          date={dialog.date}
          info={dialog.info}
          onPlanWaterFastException={
            dialog.info.sourceFastType === "dry" && tier === "premium"
              ? () => handlePlanWaterFastException(dialog.date)
              : undefined
          }
          onClose={() => setDialog({ step: "none" })}
        />
      )}

      {dialog.step === "occupiedInfo" && (
        <FastContinuationDialog
          date={dialog.date}
          info={dialog.info}
          onAdjustOriginalFast={
            tier === "premium" && dialog.info.planId
              ? () => handleAdjustOriginalFast(dialog.info.planId!)
              : undefined
          }
          onClose={() => setDialog({ step: "none" })}
        />
      )}

      {dialog.step === "logActual" && (
        <LogActualHoursDialog
          plan={dialog.plan}
          existingLog={dialog.existingLog}
          onConfirm={handleConfirmLogHours}
          onRemove={dialog.existingLog ? handleRemoveLog : undefined}
          onDeletePlan={handleDeletePlanFromLog}
          onCancel={() => setDialog({ step: "none" })}
        />
      )}

      {moonInfo && (
        <MoonHighlightDialog
          date={moonInfo.date}
          type={moonInfo.type}
          moonSuggestionRule={moonRule}
          onClose={() => setMoonInfo(null)}
        />
      )}

      {dialog.step === "upsell" && (
        <PremiumUpsellDialog message={dialog.message} onClose={() => setDialog({ step: "none" })} />
      )}
    </>
  );
}
