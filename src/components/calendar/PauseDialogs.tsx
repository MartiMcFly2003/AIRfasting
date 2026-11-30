"use client";

import { CancelLink, DialogBody, DialogShell, DialogTitle, PrimaryButton, SecondaryButton } from "./DialogPrimitives";

export type PauseReason = "unsure" | "other";

export interface IrregularPeriodDialogProps {
  onChoosePause: (reason: PauseReason) => void;
  onChooseSwitchToMoonSync: () => void;
  /** "Nothing is wrong with my cycle, I just haven't been logging it." */
  onLogMissedPeriods: () => void;
  onCancel: () => void;
}

export function IrregularPeriodDialog({
  onChoosePause,
  onChooseSwitchToMoonSync,
  onLogMissedPeriods,
  onCancel,
}: IrregularPeriodDialogProps) {
  return (
    <DialogShell>
      <DialogTitle>Your period is late</DialogTitle>
      <DialogBody>
        Going by what&apos;s been logged, your period is later than expected. If that&apos;s
        because it hasn&apos;t been entered, add the dates and this goes away. If it really is
        late, please rule out pregnancy before fasting.
      </DialogBody>
      <div className="mt-5 flex flex-col gap-2">
        <SecondaryButton onClick={onLogMissedPeriods}>
          My period came, I just didn&apos;t log it &mdash; let me add the dates
        </SecondaryButton>
        <SecondaryButton onClick={() => onChoosePause("unsure")}>
          I&apos;m unsure of the reasons, pause fasting for now
        </SecondaryButton>
        <SecondaryButton onClick={onChooseSwitchToMoonSync}>
          Period is irregular due to perimenopause, change to moon based calendar
        </SecondaryButton>
        <SecondaryButton onClick={() => onChoosePause("other")}>
          Period is irregular due to other reasons, pause fasting for now
        </SecondaryButton>
        <CancelLink onClick={onCancel}>Not now</CancelLink>
      </div>
    </DialogShell>
  );
}

export interface UnpauseDialogProps {
  onChooseRegular: () => void;
  onChoosePerimenopause: () => void;
  onCancel: () => void;
}

export function UnpauseDialog({ onChooseRegular, onChoosePerimenopause, onCancel }: UnpauseDialogProps) {
  return (
    <DialogShell>
      <DialogTitle>Unpause fasting</DialogTitle>
      <DialogBody>Fasting is currently paused. What would you like to do?</DialogBody>
      <div className="mt-5 flex flex-col gap-2">
        <PrimaryButton onClick={onChooseRegular}>
          I have a regular period again, unpause period based fasting plan
        </PrimaryButton>
        <SecondaryButton onClick={onChoosePerimenopause}>
          I have irregular periods due to perimenopause, unpause moon based fasting plan
        </SecondaryButton>
        <CancelLink onClick={onCancel}>Cancel</CancelLink>
      </div>
    </DialogShell>
  );
}

const PAUSE_REASON_COPY: Record<PauseReason, string> = {
  unsure: "reason unclear, rule out pregnancy first",
  other: "irregular cycle",
};

export interface PauseStatusStripProps {
  reason: PauseReason;
}

export function PauseStatusStrip({ reason }: PauseStatusStripProps) {
  return (
    <div className="w-full max-w-xl rounded-xl border border-coral/30 bg-coral/10 px-4 py-3 text-center font-body text-sm text-ivory">
      Fasting paused — {PAUSE_REASON_COPY[reason]} · tap your period marker to unpause
    </div>
  );
}

export interface ProlongedAbsenceDialogProps {
  /** Whole months since the most recent logged period. */
  months: number;
  /** Of the last twelve, how many she explicitly marked as having had none. */
  confirmedMonths: number;
  onStayOnMoon: () => void;
  onSwitchToWeeklyRhythm: () => void;
  onLogMissedPeriods: () => void;
  onCancel: () => void;
}

/**
 * Shown once nothing has been logged for a year.
 *
 * Twelve months without a period is the clinical definition of menopause, and this dialog
 * deliberately does not say so. The app cannot tell the difference between a cycle that ended
 * and an app that stopped being opened, and telling a woman in her forties that she is
 * menopausal on the strength of missing data would be both wrong and unkind. It says what is
 * actually known — nothing logged for a year — and lets her say which it is.
 *
 * Where she has explicitly marked months as having had no period, the absence is real rather
 * than merely unrecorded, and the copy leans on that instead.
 */
export function ProlongedAbsenceDialog({
  months,
  confirmedMonths,
  onStayOnMoon,
  onSwitchToWeeklyRhythm,
  onLogMissedPeriods,
  onCancel,
}: ProlongedAbsenceDialogProps) {
  return (
    <DialogShell>
      <DialogTitle>It&apos;s been a year</DialogTitle>
      <DialogBody>
        {confirmedMonths >= 6
          ? `You've recorded no period for ${confirmedMonths} of the last twelve months. If that's where you are now, your calendar can follow a steadier rhythm instead of waiting for a cycle.`
          : `Nothing has been logged for ${months} months. That might mean your cycle has changed, or just that the logging slipped — either is fine, and they lead different places.`}
      </DialogBody>
      <div className="mt-5 flex flex-col gap-2">
        <SecondaryButton onClick={onLogMissedPeriods}>
          I&apos;ve had periods, I just haven&apos;t logged them
        </SecondaryButton>
        <SecondaryButton onClick={onStayOnMoon}>
          Keep following the moon calendar
        </SecondaryButton>
        <SecondaryButton onClick={onSwitchToWeeklyRhythm}>
          Move to a weekly rhythm &mdash; 1 or 2 fasting days a week
        </SecondaryButton>
        <CancelLink onClick={onCancel}>Decide later</CancelLink>
      </div>
      <p className="mt-3 font-accent text-xs leading-relaxed text-ink-faint">
        Twelve months without a period is how menopause is usually defined clinically, but
        that&apos;s a conversation for you and your doctor &mdash; this is only about which
        calendar suits you.
      </p>
    </DialogShell>
  );
}
