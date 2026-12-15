"use client";

import { PHASE_LABELS } from "@/components/calendar/MonthCalendar";
import type { PhaseBlockName } from "@/lib/calendar";
import { DAY_FILL } from "./day-colours";

export interface RibbonSegment {
  block: PhaseBlockName;
  /** How many days this phase runs for — drives the segment's share of the width. */
  days: number;
}

interface PhaseRibbonProps {
  /** One cycle, in order. Not the calendar month. */
  segments: RibbonSegment[];
  current: PhaseBlockName;
  /** Which day of the cycle today is, 1-indexed, for the marker. */
  cycleDay: number;
  cycleLength: number;
}

/**
 * One cycle as a strip, with today's position marked.
 *
 * It shows the **cycle**, not the month, and the difference matters. A 31-day month laid over a
 * 28-day cycle contains five runs of phase, two of them Radiate — so a month-shaped ribbon names
 * the same phase twice, crushes the short runs too narrow to label, and answers "where am I in my
 * cycle" with a picture of something else. One cycle gives four segments, always in the same
 * order, and the marker says where in it you stand.
 *
 * Only the current phase is labelled. Radiate is four days of twenty-eight, which is about forty
 * pixels on a phone — not enough for the word, and labels that collide read worse than labels
 * that aren't there. The four names live in the legend under the grid, where there is room.
 */
export function PhaseRibbon({ segments, current, cycleDay, cycleLength }: PhaseRibbonProps) {
  const total = segments.reduce((sum, s) => sum + s.days, 0) || cycleLength;
  // Mid-day rather than the day's leading edge, so the marker sits on the day rather than on the
  // seam before it.
  const position = ((cycleDay - 0.5) / total) * 100;

  return (
    <div>
      <div className="relative">
        <div className="flex gap-[3px]" aria-hidden="true">
          {segments.map((s) => (
            <div
              key={s.block}
              style={{ flex: s.days }}
              className={`h-2.5 rounded-full ${DAY_FILL[s.block]}`}
            />
          ))}
        </div>
        <span
          aria-hidden="true"
          style={{ left: `${position}%` }}
          className="absolute top-[-3px] h-[16px] w-[2px] -translate-x-1/2 rounded-full bg-ink"
        />
      </div>

      <p className="mt-2 font-accent text-[10px] tracking-[0.14em] text-ink">
        {PHASE_LABELS[current].toUpperCase()}
        <span className="text-ink-faint">
          {" "}
          &middot; DAY {cycleDay} OF {cycleLength}
        </span>
      </p>
    </div>
  );
}
