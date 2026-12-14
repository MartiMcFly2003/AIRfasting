"use client";

import { useState } from "react";
import type { Track } from "@/lib/calendar";
import { CancelLink, DialogBody, DialogShell, DialogTitle, PrimaryButton, SecondaryButton } from "./DialogPrimitives";

/** The tracks reachable by hand — the 6 onboarding track values collapse onto these, since the
 *  finer distinctions (moon_sync_bridging, gentle_starter) only matter to onboarding's
 *  automatic derivation.
 *
 *  weekly_rhythm and no_cycle share a protocol and are both reached through the third option,
 *  which is why the dialog asks a second question before it can answer: they are the coach's
 *  two pathways through the weekly rhythm, and only she knows which hormone guidance belongs
 *  on each. Nothing differs between them in the app today beyond the note below — the track is
 *  recorded now so that guidance has somewhere to land. */
export type FastingRhythmOption = "menstrual" | "moon_sync" | "weekly_rhythm" | "no_cycle";

const RHYTHM_OPTIONS: { track: Exclude<FastingRhythmOption, "no_cycle">; label: string }[] = [
  { track: "menstrual", label: "Cycling women — regular cycle, calendar follows your period" },
  { track: "moon_sync", label: "Perimenopausal women — irregular cycle, calendar follows the moon instead" },
  { track: "weekly_rhythm", label: "No cycle — calendar follows a weekly rhythm you set yourself" },
];

/** The coach's own words for somebody taking this rhythm without a cycle behind it. */
const NO_CYCLE_NOTE =
  "You're welcome to use this as your own fasting rhythm. We won't show hormone tips on this pathway.";

export interface ChangeRhythmDialogProps {
  currentTrack: Track;
  onChoose: (track: FastingRhythmOption) => void;
  onCancel: () => void;
}

type Step = { name: "choose" } | { name: "menopause" } | { name: "noCycleNote" };

export function ChangeRhythmDialog({ currentTrack, onChoose, onCancel }: ChangeRhythmDialogProps) {
  const [step, setStep] = useState<Step>({ name: "choose" });

  if (step.name === "menopause") {
    return (
      <DialogShell>
        <DialogTitle>Are you in menopause?</DialogTitle>
        <DialogBody>
          The rhythm is the same either way. Your answer decides whether we show you hormone guidance
          alongside it.
        </DialogBody>
        <div className="mt-5 flex flex-col gap-2">
          <SecondaryButton onClick={() => onChoose("weekly_rhythm")}>Yes</SecondaryButton>
          <SecondaryButton onClick={() => setStep({ name: "noCycleNote" })}>No</SecondaryButton>
          <CancelLink onClick={() => setStep({ name: "choose" })}>Back</CancelLink>
        </div>
      </DialogShell>
    );
  }

  if (step.name === "noCycleNote") {
    return (
      <DialogShell>
        <DialogTitle>Your own rhythm</DialogTitle>
        <DialogBody>{NO_CYCLE_NOTE}</DialogBody>
        <div className="mt-5 flex flex-col gap-2">
          <PrimaryButton onClick={() => onChoose("no_cycle")}>Switch to the weekly rhythm</PrimaryButton>
          <CancelLink onClick={() => setStep({ name: "menopause" })}>Back</CancelLink>
        </div>
      </DialogShell>
    );
  }

  return (
    <DialogShell>
      <DialogTitle>Change fasting rhythm</DialogTitle>
      <DialogBody>Choose whichever of these best matches you right now.</DialogBody>
      <div className="mt-5 flex flex-col gap-2">
        {RHYTHM_OPTIONS.map(({ track, label }) => {
          // no_cycle is the same option as weekly_rhythm, reached by answering "no" below, so
          // somebody already on it is already here. Spelled out rather than compared by
          // protocol, which would also swallow gentle_starter and moon_sync_bridging and stop
          // those people ever choosing the moon rhythm by name.
          const isCurrent = currentTrack === track || (track === "weekly_rhythm" && currentTrack === "no_cycle");
          return (
            <SecondaryButton
              key={track}
              onClick={() => (track === "weekly_rhythm" ? setStep({ name: "menopause" }) : onChoose(track))}
              disabled={isCurrent}
            >
              {label}
              {isCurrent ? " (current)" : ""}
            </SecondaryButton>
          );
        })}
        <CancelLink onClick={onCancel}>Cancel</CancelLink>
      </div>
    </DialogShell>
  );
}
