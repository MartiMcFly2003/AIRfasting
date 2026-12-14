"use client";

import { useState } from "react";
import type { SVGProps } from "react";

function ChevronDown(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

const MOON_SYNC_COPY: string[] = [
  "Your cycle is irregular, so instead of predicting from your last period, this calendar syncs your fasting rhythm to the moon — anchored to the most recent new moon.",
  "Four phases repeat with the moon: Rise and Radiate are fasting-friendly windows, Bloom and Rest are nourish-only days with no fasting recommended. You can see exactly which day each phase starts by the small rising-sun icon (Rise) or radiating-sun icon (Radiate) in the corner of that day.",
  "Tap any Rise (yellow) or Radiate (coral) day directly to plan a fast — set the type, start time and length.",
  "Use \"Log period start\" whenever your period actually begins — it doesn't move the phase colours, but keeps your cycle history accurate.",
  "Want to fast on a Bloom or Rest day anyway? \"Plan a fast outside my rhythm\" below the calendar lets you pick any date and time.",
  "Every AIR rhythm breathes with the moon. On this one your fast day is the day after the full moon, and the day after the new moon too — the moon has turned, and your body turns with it rather than against it.",
  "So the day after each moon gets a thin gold ring whenever your rhythm allows fasting there — tap it to plan a fast. The moon’s own day stays faint and asks nothing of you; eat light and avoid grains if you would like to mark it.",
  "Ekadashi is a light-eating day on this rhythm rather than a fast day, while your body regulates and settles. After about three months, once this rhythm feels safe in your body, you can choose to fast on Ekadashi too.",
];

/** Explains the moon-synced phase cycle, mirroring WeeklyRhythmInstructions for Protocol 3 —
 *  this track's phases come from the lunar cycle rather than a logged period, which isn't
 *  obvious just from looking at the calendar. Collapsed by default so it doesn't sit as a
 *  wall of text above the calendar on every visit. */
export function MoonSyncInstructions() {
  const [open, setOpen] = useState(false);

  return (
    <div className="w-full max-w-xl rounded-xl border border-ivory/10">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left font-accent text-sm text-ivory"
      >
        How does this cycle and calendar work?
        <ChevronDown className={`h-4 w-4 shrink-0 text-silver transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul className="flex flex-col gap-2 border-t border-ivory/10 px-4 py-3 font-body text-sm text-ivory">
          {MOON_SYNC_COPY.map((line) => (
            <li key={line} className="flex gap-2">
              <span className="shrink-0 text-silver">·</span>
              <span>{line}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
