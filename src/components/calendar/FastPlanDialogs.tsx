"use client";

import { useState } from "react";
import type { ISODate } from "@/lib/calendar";
import { AIR_FAST_LADDER, DEEP_FAST_HOURS, nextAirFastStep } from "@/lib/calendar/air-fast-ladder";
import { weekendClearDeepFastDays } from "@/lib/calendar/protocol3-weekly-rhythm";
import {
  fastTypeArticle,
  fastTypeLabel,
  fastTypeLabelLower,
  fastTypeLabelWithArticle,
  type FastLog,
  type FastPlan,
  type FastType,
} from "@/lib/calendar/fast-plans";
import {
  computeFastEnd,
  runsPastMorning,
  DRY_DISCLAIMER_THRESHOLD_HOURS,
  REFEED_THRESHOLD_HOURS,
  type FastOccupiedInfo,
  type RefeedDayInfo,
  MAX_PLANNABLE_FAST_HOURS,
} from "@/lib/calendar/refeed";
import { CancelLink, DialogBody, DialogShell, DialogTitle, PrimaryButton, SecondaryButton } from "./DialogPrimitives";
import { DryFastIcon, FastClockIcon, WaterFastIcon } from "./PhaseIcons";

/** "Wednesday" — for naming a day you are being offered rather than one you have chosen. */
function weekdayName(date: ISODate): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
}

function formatDateLabel(date: ISODate): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function formatTimeLabel(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${period}`;
}

/** Colour only. The words come from fastTypeLabel, so one file owns them. */
const FAST_TYPE_STYLE: Record<FastType, { ring: string; solidBg: string; text: string }> = {
  water: { ring: "ring-silver", solidBg: "bg-silver", text: "text-silver" },
  dry: { ring: "ring-gold", solidBg: "bg-gold", text: "text-gold" },
};

function FastTypeButton({
  type,
  selected,
  onSelect,
}: {
  type: FastType;
  selected: boolean;
  onSelect: () => void;
}) {
  const style = FAST_TYPE_STYLE[type];
  const Icon = type === "water" ? WaterFastIcon : DryFastIcon;
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`flex flex-1 flex-col items-center gap-1.5 rounded-xl border px-3 py-3 font-accent text-xs transition-colors ${
        selected ? `${style.solidBg} border-transparent text-ink` : `border-ivory/20 text-ivory hover:bg-ivory/10`
      }`}
    >
      <Icon className={`h-5 w-5 ${selected ? "text-ink" : style.text}`} />
      {fastTypeLabel(type)}
    </button>
  );
}

function dateRangeLabel(dates: ISODate[]): string {
  if (dates.length === 1) return dates[0];
  return `${dates[0]} – ${dates[dates.length - 1]}`;
}

export interface PlanFastDialogProps {
  /** 1+ contiguous dates from a single click or a committed drag range. */
  dates: ISODate[];
  /** "Rise" or "Radiate" — for title/body copy. */
  blockLabel: string;
  /** Set when editing a single already-planned day. */
  existingPlan?: FastPlan;
  /** Preselects the fast-type picker — used when opening this dialog via the dry→water
   *  refeed exception, where planning a water fast is the whole point of the exception. */
  initialFastType?: FastType;
  /** Earliest allowed "HH:MM" start time — set when opening via the dry→water exception on
   *  the source dry fast's own end date, so the new water fast can't start before the dry fast
   *  actually finished (that date's earlier hours are still occupied by the dry fast's tail). */
  minStartTime?: string;
  /** Contextual copy on typical fast durations — informational only, shown to every tier. */
  durationTip?: string;
  /** Set when this day is being planned because a moon date falls on it — names the moon date
   *  and says why it is offered, which is the explanation the glyph's own tap used to give. */
  moonNote?: string;
  /** Replaces the default "A {blockLabel} day — fasting is supportive here" body copy — used
   *  when planning a date that isn't a fasting-supportive day at all (the "outside my rhythm"
   *  flow), where that default sentence wouldn't be accurate. */
  bodyOverride?: string;
  /** Everything logged so far, for the Air-fast ladder: the next step is earned by having
   *  actually completed the one below it. Absent means no ladder — the dev harness and any
   *  caller with no history to hand. */
  fastLogs?: FastLog[];
  /** Onboarding’s “have you tried dry fasting?” answer. True takes the ladder away. */
  dryFastingExperience?: boolean | null;
  /** Called when she says so here instead. Absent hides the offer — there is no point showing
   *  a claim nothing can record. */
  onConfirmExperienced?: () => void;
  /** Offer to move this fast off the weekend — the weekly rhythm's deep fast, where the prep
   *  day, the fast and the nourish day are three days that can swallow a family Saturday. Only
   *  ever for a single date; a drag range is somebody choosing days for themselves. */
  offerWeekendClearMove?: boolean;
  /** The dates carry the chosen day back, because the dialog can now move it. */
  onConfirm: (fastType: FastType, plannedHours: number, startTime: string, dates: ISODate[]) => void;
  onRemove?: () => void;
  onCancel: () => void;
}

export function PlanFastDialog({
  dates,
  blockLabel,
  existingPlan,
  initialFastType,
  minStartTime,
  durationTip,
  moonNote,
  bodyOverride,
  fastLogs,
  dryFastingExperience,
  onConfirmExperienced,
  offerWeekendClearMove,
  onConfirm,
  onRemove,
  onCancel,
}: PlanFastDialogProps) {
  const [step, setStep] = useState<"form" | "disclaimer">("form");
  // Owned here rather than by the caller, because moving the fast is one of the things this
  // dialog can now do and re-opening it on another date would lose everything typed so far.
  const [plannedDates, setPlannedDates] = useState<ISODate[]>(dates);
  const moved = plannedDates[0] !== dates[0];
  const [fastType, setFastType] = useState<FastType | null>(existingPlan?.fastType ?? initialFastType ?? null);
  const [hours, setHours] = useState(existingPlan?.plannedHours != null ? String(existingPlan.plannedHours) : "");
  const [startTime, setStartTime] = useState(existingPlan?.startTime ?? "");

  const parsedHours = hours.trim() === "" ? null : Number(hours);
  // Upper bound as well as lower. "> 0" was the whole check, so any number at all was a
  // plannable fast, and the refeed window it implied scaled straight off it.
  const validHours =
    parsedHours !== null &&
    Number.isFinite(parsedHours) &&
    parsedHours > 0 &&
    parsedHours <= MAX_PLANNABLE_FAST_HOURS;
  const hoursTooLong =
    parsedHours !== null && Number.isFinite(parsedHours) && parsedHours > MAX_PLANNABLE_FAST_HOURS;
  // The ladder governs Air fasts only. A water fast of any length was never gated and still
  // is not — it is the dry fast the coach asks people to grow into.
  const airStep = nextAirFastStep(fastLogs ?? [], dryFastingExperience);
  const onLadder = fastType === "dry" && airStep !== null;
  const offeredHours: readonly number[] = onLadder ? [airStep!] : DEEP_FAST_HOURS;
  // Checked against what was typed, not only what was tapped: a step nothing enforced would be
  // a suggestion, and the hours field is still free text.
  const aboveAirStep =
    onLadder && parsedHours !== null && Number.isFinite(parsedHours) && parsedHours > airStep!;

  const isLongFast = validHours && parsedHours! >= REFEED_THRESHOLD_HOURS;
  // Saving several long fasts on consecutive days in one drag-range action would create
  // back-to-back long fasts with no refeed between them — exactly what refeed blocking exists
  // to prevent. A long fast can only be planned one day at a time.
  const multiDayLongFastBlocked = isLongFast && dates.length > 1;
  const startsBeforeMinTime = !!minStartTime && startTime.trim() !== "" && startTime < minStartTime;
  const canSave =
    !!fastType &&
    startTime.trim() !== "" &&
    validHours &&
    !multiDayLongFastBlocked &&
    !startsBeforeMinTime &&
    !aboveAirStep;

  const endPreview =
    plannedDates.length === 1 && fastType && startTime.trim() !== "" && validHours
      ? computeFastEnd(plannedDates[0], startTime, parsedHours!)
      : null;

  // Only worth offering while the day is still the caller's own suggestion. Once she has moved
  // it the question has been answered, whichever way she answered it.
  const weekendClearDays =
    offerWeekendClearMove && plannedDates.length === 1 && !moved
      ? weekendClearDeepFastDays(plannedDates[0])
      : [];

  function handleSaveClick() {
    if (!canSave || !fastType) return;
    if (fastType === "dry" && parsedHours! >= DRY_DISCLAIMER_THRESHOLD_HOURS) {
      setStep("disclaimer");
      return;
    }
    onConfirm(fastType, parsedHours!, startTime, plannedDates);
  }

  if (step === "disclaimer") {
    return (
      <DialogShell>
        <DialogTitle>Extended air fasting</DialogTitle>
        <DialogBody>
          {`Air fasts — no food and no water — of ${DRY_DISCLAIMER_THRESHOLD_HOURS} hours or longer are for experienced fasters only. Make sure you've prepared properly beforehand, and follow proper refeeding guidelines afterward — your body needs both to handle a fast this long safely.`}
        </DialogBody>
        <div className="mt-5 flex flex-col gap-2">
          <PrimaryButton onClick={() => fastType && onConfirm(fastType, parsedHours!, startTime, plannedDates)}>
            I understand, save plan
          </PrimaryButton>
          <CancelLink onClick={() => setStep("form")}>Back</CancelLink>
        </div>
      </DialogShell>
    );
  }

  return (
    <DialogShell>
      <DialogTitle>
        {existingPlan ? "Edit your planned fast" : `Plan a fast — ${dateRangeLabel(plannedDates)}`}
      </DialogTitle>
      <DialogBody>
        {bodyOverride
          ? bodyOverride
          : dates.length > 1
            ? `Applies the same choice to all ${dates.length} selected ${blockLabel} days.`
            : // Derived, not written: the four phase names have been renamed once already
              // ("A Inhale day" was live for a while), and a hardcoded article silently reads
              // wrong the moment a phase name starts with a vowel.
              `${/^[AEIOU]/i.test(blockLabel) ? "An" : "A"} ${blockLabel} day — fasting is supportive here if you'd like to plan one.`}
      </DialogBody>

      {moonNote && !moved && (
        <p className="mt-3 rounded-lg border border-gold/30 bg-gold/5 px-3 py-2 font-body text-sm text-gold">
          {moonNote}
        </p>
      )}

      {weekendClearDays.length > 0 && (
        <div className="mt-3 rounded-lg border border-ivory/20 bg-ivory/5 px-3 py-2">
          <p className="font-body text-sm text-silver">
            {`Your prep day, this fast and the nourish day after it cover part of the weekend. ${weekendClearDays
              .map(weekdayName)
              .join(", ")
              .replace(/, ([^,]*)$/, " or $1")} would keep it clear.`}
          </p>
          <div className="mt-2 flex gap-2">
            {weekendClearDays.map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => setPlannedDates([day])}
                className="flex-1 rounded-lg border border-ivory/20 px-2 py-1.5 font-accent text-xs text-ivory hover:bg-ivory/10"
              >
                {weekdayName(day)}
              </button>
            ))}
          </div>
        </div>
      )}

      {moved && (
        <p className="mt-3 font-accent text-xs text-silver">{`Moved to ${formatDateLabel(plannedDates[0])}.`}</p>
      )}

      <div className="mt-4 flex gap-2">
        <FastTypeButton type="water" selected={fastType === "water"} onSelect={() => setFastType("water")} />
        <FastTypeButton type="dry" selected={fastType === "dry"} onSelect={() => setFastType("dry")} />
      </div>

      <label className="mt-4 flex items-center gap-2 rounded-lg border border-ivory/20 px-3 py-2">
        <FastClockIcon className="h-4 w-4 shrink-0 text-silver" />
        <input
          type="time"
          value={startTime}
          onChange={(e) => setStartTime(e.target.value)}
          className="w-full bg-transparent font-body text-sm text-ivory [color-scheme:light] focus:outline-none"
        />
      </label>

      {/* The coach's four lengths, and while climbing the Air ladder just the next step. The
          free field below stays either way: these are what to reach for first, not the whole
          range of what a body can be asked for. */}
      <div className="mt-2 flex gap-2">
        {offeredHours.map((option) => {
          const selected = parsedHours === option;
          return (
            <button
              key={option}
              type="button"
              onClick={() => setHours(String(option))}
              aria-pressed={selected}
              className={`flex-1 rounded-lg border px-3 py-2 font-accent text-sm transition-colors ${
                selected
                  ? "border-transparent bg-action text-action-ink"
                  : "border-ivory/20 text-ivory hover:bg-ivory/10"
              }`}
            >
              {option}h
            </button>
          );
        })}
      </div>

      <label className="mt-2 flex items-center gap-2 rounded-lg border border-ivory/20 px-3 py-2">
        <FastClockIcon className="h-4 w-4 shrink-0 text-silver" />
        <input
          type="number"
          min={1}
          max={72}
          placeholder="Target hours"
          value={hours}
          onChange={(e) => setHours(e.target.value)}
          className="w-full bg-transparent font-body text-sm text-ivory placeholder:text-silver/60 focus:outline-none"
        />
      </label>

      {onLadder && (
        <div className="mt-2">
          <p className="font-body text-xs text-silver">
            {`Air fasts are built up to in steps — ${AIR_FAST_LADDER.join("h, then ")}h. ${airStep}h is your next one, and the longer lengths open once you have logged it.`}
          </p>
          {onConfirmExperienced && (
            <button
              type="button"
              onClick={onConfirmExperienced}
              className="mt-1 font-accent text-xs text-gold underline underline-offset-2 hover:text-ivory"
            >
              I have air fasted before — let me choose
            </button>
          )}
        </div>
      )}

      {durationTip && <p className="mt-2 font-body text-xs text-silver">{durationTip}</p>}

      {endPreview && (
        <p className="mt-2 font-accent text-xs text-silver">
          Ends {formatDateLabel(endPreview.endDate)} at {formatTimeLabel(endPreview.endTime)}
        </p>
      )}

      {hoursTooLong && (
        <p className="mt-2 font-accent text-xs text-coral">
          {`The longest fast you can plan here is ${MAX_PLANNABLE_FAST_HOURS}h. For anything longer, plan it in stages and log what actually happens.`}
        </p>
      )}

      {aboveAirStep && (
        <p className="mt-2 font-accent text-xs text-coral">
          {`${airStep}h is your next step up. Log one first and the longer lengths open — or say you have air fasted before.`}
        </p>
      )}

      {multiDayLongFastBlocked && (
        <p className="mt-2 font-accent text-xs text-coral">
          Fasts of {REFEED_THRESHOLD_HOURS}h or longer need their own refeed period afterward — plan one day at a
          time for a fast this long.
        </p>
      )}

      {startsBeforeMinTime && minStartTime && (
        <p className="mt-2 font-accent text-xs text-coral">
          {`Can't start before ${formatTimeLabel(minStartTime)} — the prior fast doesn't end until then.`}
        </p>
      )}

      <div className="mt-5 flex flex-col gap-2">
        <PrimaryButton onClick={handleSaveClick} disabled={!canSave}>
          Save plan
        </PrimaryButton>
        {onRemove && <SecondaryButton onClick={onRemove}>Delete fast</SecondaryButton>}
        <CancelLink onClick={onCancel}>Cancel</CancelLink>
      </div>
    </DialogShell>
  );
}

export interface RefeedInfoDialogProps {
  date: ISODate;
  info: RefeedDayInfo;
  /** Only offered when info.sourceFastType is "dry" — the whole point of the exception. */
  onPlanWaterFastException?: () => void;
  onClose: () => void;
}

export function RefeedInfoDialog({ date, info, onPlanWaterFastException, onClose }: RefeedInfoDialogProps) {
  const allowException = info.sourceFastType === "dry" && !!onPlanWaterFastException;
  // The source fast's own end date is part refeed, part still its actual tail — say so
  // precisely rather than implying the whole day was always free.
  const isFastEndDate = date === info.sourceFastEndDate;

  return (
    <DialogShell>
      <p className="font-accent text-xs uppercase tracking-wider text-gold">{formatDateLabel(date)}</p>
      <div className="mt-1">
        <DialogTitle>Refeed day</DialogTitle>
      </div>
      <DialogBody>
        {isFastEndDate
          ? `Your ${fastTypeLabelLower(info.sourceFastType)} was already defined to end at ${formatTimeLabel(info.sourceFastEndTime)} today. From then on, this day is set aside for refeeding — reintroducing food gradually rather than jumping straight back to normal meals. Start light (broth, soft fruit, small portions) and build back up over the next day or two. This block runs through ${formatDateLabel(info.refeedUntil)}.`
          : `This day follows ${fastTypeLabelWithArticle(info.sourceFastType)} of ${REFEED_THRESHOLD_HOURS} hours or more, so it's set aside for refeeding — reintroducing food gradually rather than jumping straight back to normal meals. Start light (broth, soft fruit, small portions) and build back up over the next day or two. This block runs through ${formatDateLabel(info.refeedUntil)}.`}
        {allowException &&
          (isFastEndDate
            ? ` Following an air fast with a water fast is an exception to this block — you can plan one here, starting no earlier than ${formatTimeLabel(info.sourceFastEndTime)}.`
            : " Following an air fast with a water fast is an exception to this block, if you'd like to plan one here.")}
      </DialogBody>
      <div className="mt-5 flex flex-col gap-2">
        {allowException && (
          <SecondaryButton onClick={onPlanWaterFastException}>Plan a water fast here instead</SecondaryButton>
        )}
        <CancelLink onClick={onClose}>Close</CancelLink>
      </div>
    </DialogShell>
  );
}

export interface FastContinuationDialogProps {
  /** Offered when this day still has room for another fast after the current one finishes —
   *  the evening of a morning that belonged to the night before. */
  onPlanLaterToday?: () => void;
  /** The time that fast could begin, for saying so plainly rather than making them discover it. */
  earliestNextStart?: string | null;
  date: ISODate;
  info: FastOccupiedInfo;
  /** Only offered when info.planId is set (a real plan to edit) and the caller allows editing
   *  (premium tier) — an ad-hoc live-tracked fast has no plan for this to point at. */
  onAdjustOriginalFast?: () => void;
  onClose: () => void;
}

/** Shown for a day that's still occupied by an earlier fast's tail (started the day before,
 *  or earlier, and runs into this one) but isn't itself a refeed day — e.g. a fast under the
 *  refeed threshold that simply crosses midnight. */
export function FastContinuationDialog({
  date,
  info,
  onAdjustOriginalFast,
  onPlanLaterToday,
  earliestNextStart,
  onClose,
}: FastContinuationDialogProps) {
  return (
    <DialogShell>
      <p className="font-accent text-xs uppercase tracking-wider text-gold">{formatDateLabel(date)}</p>
      <div className="mt-1">
        <DialogTitle>
          {runsPastMorning(info, date) ? "This fast is still running" : "Fast already in progress"}
        </DialogTitle>
      </div>
      <DialogBody>
        {`This is one ${info.fastType} fast, shown on every day it covers — not a separate fast each day.`}
      </DialogBody>

      {/* The same three facts whichever day was tapped. A fast spanning three days puts a marker
          on all three, and each of them has to describe the whole thing identically, or the
          calendar starts telling three different stories about one fast. */}
      <dl className="mt-3 flex flex-col gap-1.5">
        <div className="flex justify-between gap-3">
          <dt className="font-accent text-xs uppercase tracking-wider text-silver">Started</dt>
          <dd className="font-body text-sm text-ivory">
            {`${formatDateLabel(info.startDate)} at ${formatTimeLabel(info.startTime)}`}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="font-accent text-xs uppercase tracking-wider text-silver">Total length</dt>
          <dd className="font-body text-sm text-ivory">
            {`${info.totalHours} hour${info.totalHours === 1 ? "" : "s"}`}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="font-accent text-xs uppercase tracking-wider text-silver">Ends</dt>
          <dd className="font-body text-sm text-ivory">
            {`${formatDateLabel(info.endDate)} at ${formatTimeLabel(info.endTime)}`}
          </dd>
        </div>
      </dl>

      <p className="mt-3 font-body text-sm leading-relaxed text-silver">
        To change your fasting window, adjust this fast rather than planning another one on a day
        it already covers.
      </p>
      <div className="mt-5 flex flex-col gap-2">
        {onPlanLaterToday && earliestNextStart && (
          <PrimaryButton onClick={onPlanLaterToday}>
            {`Plan another fast from ${formatTimeLabel(earliestNextStart)}`}
          </PrimaryButton>
        )}
        {onAdjustOriginalFast && (
          <SecondaryButton onClick={onAdjustOriginalFast}>Adjust the original fast</SecondaryButton>
        )}
        <CancelLink onClick={onClose}>Close</CancelLink>
      </div>
    </DialogShell>
  );
}

export interface LogActualHoursDialogProps {
  plan: FastPlan;
  existingLog?: FastLog;
  onConfirm: (actualMinutes: number) => void;
  /** Clears just the logged actual-hours entry, leaving the underlying plan (and its date)
   *  in place — only offered once a log actually exists to remove. */
  onRemove?: () => void;
  /** Deletes the underlying plan itself (and any log on it) — offered regardless of whether
   *  it's been logged yet, since a planned-but-unlogged past/today fast otherwise has no way
   *  to be removed from here at all. */
  onDeletePlan?: () => void;
  onCancel: () => void;
}

export function LogActualHoursDialog({
  plan,
  existingLog,
  onConfirm,
  onRemove,
  onDeletePlan,
  onCancel,
}: LogActualHoursDialogProps) {
  const initialMinutes = existingLog?.actualMinutes ?? 0;
  const [hours, setHours] = useState(String(Math.floor(initialMinutes / 60)));
  const [minutes, setMinutes] = useState(String(initialMinutes % 60));

  function handleSave() {
    const h = Number(hours) || 0;
    const m = Number(minutes) || 0;
    const total = h * 60 + m;
    if (total <= 0) return;
    onConfirm(total);
  }

  const style = FAST_TYPE_STYLE[plan.fastType];

  return (
    <DialogShell>
      <DialogTitle>Log your fast — {plan.plannedDate}</DialogTitle>
      <DialogBody>
        {/* The article has to agree with whichever word comes next, and "air" moved it: with
            hours that word is the number ("a 24h air fast"), without them it is the type
            itself ("an air fast", "a water fast"). */}
        You planned{" "}
        {plan.plannedHours
          ? `a ${plan.plannedHours}h `
          : `${fastTypeArticle(plan.fastType)} `}
        <span className={style.text}>{fastTypeLabelLower(plan.fastType)}</span>. How long did it
        actually run?
      </DialogBody>

      <div className="mt-4 flex items-center gap-2">
        <FastClockIcon className="h-4 w-4 shrink-0 text-silver" />
        <input
          type="number"
          min={0}
          max={72}
          value={hours}
          onChange={(e) => setHours(e.target.value)}
          className="w-16 rounded-lg border border-ivory/20 bg-transparent px-2 py-2 text-center font-body text-sm text-ivory focus:outline-none"
        />
        <span className="font-body text-sm text-silver">h</span>
        <input
          type="number"
          min={0}
          max={59}
          value={minutes}
          onChange={(e) => setMinutes(e.target.value)}
          className="w-16 rounded-lg border border-ivory/20 bg-transparent px-2 py-2 text-center font-body text-sm text-ivory focus:outline-none"
        />
        <span className="font-body text-sm text-silver">min</span>
      </div>

      <div className="mt-5 flex flex-col gap-2">
        <PrimaryButton onClick={handleSave}>Save</PrimaryButton>
        {onRemove && <SecondaryButton onClick={onRemove}>Remove log</SecondaryButton>}
        {onDeletePlan && <SecondaryButton onClick={onDeletePlan}>Delete fast</SecondaryButton>}
        <CancelLink onClick={onCancel}>Cancel</CancelLink>
      </div>
    </DialogShell>
  );
}
/** The lengths Divya's design offers on Today, in her order.
 *
 *  Separate from DEEP_FAST_HOURS, which is the planning ladder: these are the lengths somebody
 *  reaches for when they decide to begin right now. 16 is pre-selected because it is where her
 *  own mock sits and where most people start. */
const START_FAST_HOURS = [12, 16, 20, 24, 36] as const;

export interface StartFastDialogProps {
  initialFastType?: FastType;
  /** Shown in body copy when this fast will link to an existing plan, e.g. "today's planned water fast". */
  linkedPlanLabel?: string;
  /** Contextual copy on typical fast durations — informational only, shown to every tier. */
  durationTip?: string;
  onConfirm: (fastType: FastType, goalHours: number | null) => void;
  onCancel: () => void;
}

export function StartFastDialog({
  initialFastType,
  linkedPlanLabel,
  durationTip,
  onConfirm,
  onCancel,
}: StartFastDialogProps) {
  const [fastType, setFastType] = useState<FastType | null>(initialFastType ?? null);
  const [goalHours, setGoalHours] = useState<number | null>(16);
  const [step, setStep] = useState<"form" | "disclaimer">("form");

  // Starting a long air fast clears the same bar as planning one. Without this check the
  // quickest route to a 36-hour dry fast would also be the only one with no warning on it.
  function handleStart() {
    if (!fastType) return;
    if (fastType === "dry" && goalHours !== null && goalHours >= DRY_DISCLAIMER_THRESHOLD_HOURS) {
      setStep("disclaimer");
      return;
    }
    onConfirm(fastType, goalHours);
  }

  if (step === "disclaimer") {
    return (
      <DialogShell>
        <DialogTitle>Extended air fasting</DialogTitle>
        <DialogBody>
          {`Air fasts — no food and no water — of ${DRY_DISCLAIMER_THRESHOLD_HOURS} hours or longer are for experienced fasters only. Make sure you've prepared properly beforehand, and follow proper refeeding guidelines afterward — your body needs both to handle a fast this long safely.`}
        </DialogBody>
        <div className="mt-5 flex flex-col gap-2">
          <PrimaryButton onClick={() => fastType && onConfirm(fastType, goalHours)}>
            I understand, start fast
          </PrimaryButton>
          <CancelLink onClick={() => setStep("form")}>Back</CancelLink>
        </div>
      </DialogShell>
    );
  }

  return (
    <DialogShell>
      <DialogTitle>Start a fast</DialogTitle>
      <DialogBody>
        {linkedPlanLabel ? `This will log against ${linkedPlanLabel}.` : "Choose a type and a length to start tracking now."}
      </DialogBody>

      <div className="mt-4 flex gap-2">
        <FastTypeButton type="water" selected={fastType === "water"} onSelect={() => setFastType("water")} />
        <FastTypeButton type="dry" selected={fastType === "dry"} onSelect={() => setFastType("dry")} />
      </div>

      {/* A length, not only a type.
          Without one the fast was stored open-ended, and then the ring on Today had nothing to
          fill toward while the fasting portal called that same fast "open-ended" — one fast,
          two different stories about it. Open is still on offer, because fasting with no target
          is a real choice rather than a missing answer. */}
      <fieldset className="mt-4">
        <legend className="font-accent text-xs font-semibold uppercase tracking-[0.2em] text-silver">
          How long
        </legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {START_FAST_HOURS.map((option) => {
            const selected = goalHours === option;
            return (
              <button
                key={option}
                type="button"
                onClick={() => setGoalHours(option)}
                aria-pressed={selected}
                className={`min-w-[56px] flex-1 rounded-lg border px-3 py-2 font-accent text-sm transition-colors ${
                  selected
                    ? "border-transparent bg-action text-action-ink"
                    : "border-ivory/20 text-ivory hover:bg-ivory/10"
                }`}
              >
                {option}h
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setGoalHours(null)}
            aria-pressed={goalHours === null}
            className={`min-w-[56px] flex-1 rounded-lg border px-3 py-2 font-accent text-sm transition-colors ${
              goalHours === null
                ? "border-transparent bg-action text-action-ink"
                : "border-ivory/20 text-ivory hover:bg-ivory/10"
            }`}
          >
            Open
          </button>
        </div>
      </fieldset>

      {durationTip && <p className="mt-2 font-body text-xs text-silver">{durationTip}</p>}

      <div className="mt-5 flex flex-col gap-2">
        <PrimaryButton onClick={handleStart} disabled={!fastType}>
          Start
        </PrimaryButton>
        <CancelLink onClick={onCancel}>Cancel</CancelLink>
      </div>
    </DialogShell>
  );
}
