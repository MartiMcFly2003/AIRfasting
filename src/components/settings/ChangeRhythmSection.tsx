"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChangeRhythmDialog, type FastingRhythmOption } from "@/components/calendar/ChangeRhythmDialog";
import type { Track } from "@/lib/calendar";
import { savePauseState, saveTrack } from "@/lib/calendar/persistence/profile-fields";

const TRACK_LABELS: Record<string, string> = {
  menstrual: "Follows your period",
  moon_sync: "Follows the moon",
  moon_sync_bridging: "Follows the moon",
  gentle_starter: "Follows the moon",
  weekly_rhythm: "A weekly rhythm you set",
  no_cycle: "A weekly rhythm you set",
};

/**
 * Which rhythm the calendar follows.
 *
 * This was a small text button under the calendar. It is not a calendar control: it decides
 * which protocol the whole app runs on, it is changed about twice a year, and Divya's Rhythm
 * screen has nothing like it. Settings is where a once-a-year switch belongs.
 *
 * Changing it clears any automatic pause, exactly as it did before — otherwise a stale
 * "Fasting paused" strip could sit on a track whose detection logic no longer runs. And it
 * refreshes, because the calendar reads the track on the server and would otherwise keep
 * drawing the old protocol's phases until a hard reload.
 */
export function ChangeRhythmSection({ userId, track }: { userId: string; track: Track }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function choose(next: FastingRhythmOption) {
    setOpen(false);
    setError(null);
    void Promise.all([saveTrack(userId, next), savePauseState(userId, null)])
      .then(() => router.refresh())
      .catch((e: unknown) => {
        console.error(e);
        setError(e instanceof Error ? e.message : "Something went wrong saving your change.");
      });
  }

  return (
    <div className="flex flex-col gap-2">
      <h3 className="font-accent text-xs uppercase tracking-[0.18em] text-ink-faint">
        Fasting rhythm
      </h3>
      <p className="font-body text-sm text-ink-muted">
        {TRACK_LABELS[track] ?? "Follows your period"}
      </p>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="self-start font-accent text-xs text-silver hover:text-ivory hover:underline"
      >
        Change fasting rhythm
      </button>

      {error && (
        <p role="alert" className="font-body text-sm text-rose">
          {error}
        </p>
      )}

      {open && (
        <ChangeRhythmDialog
          currentTrack={track}
          onChoose={choose}
          onCancel={() => setOpen(false)}
        />
      )}
    </div>
  );
}
