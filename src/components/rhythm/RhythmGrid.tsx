"use client";

import { PHASE_LABELS } from "@/components/calendar/MonthCalendar";
import type { ISODate, MoonHighlightType, PhaseBlockName } from "@/lib/calendar";
import { DAY_FILL, DAY_MARK, DAY_MARK_BORDER, DAY_MARK_RING } from "./day-colours";

export interface RhythmDay {
  date: ISODate;
  dayOfMonth: number;
  block: PhaseBlockName;
  fastingPossible: boolean;
  /** A moon date falling on this day, if any. Stays in this grid on purpose — see the note below. */
  moon: MoonHighlightType | null;
  planned: boolean;
}

interface RhythmGridProps {
  days: RhythmDay[];
  /** Blank cells before the 1st, so the month starts on the right weekday. */
  leadingBlanks: number;
  today: ISODate;
  onSelect?: (date: ISODate) => void;
}

/** The two phases you fast in. The other two are the nourishing pair. */
const FAST_FRIENDLY = new Set<PhaseBlockName>(["inhale", "radiate"]);

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

/**
 * The month as circles.
 *
 * The moon markers live here rather than in the Sacred tab, and that is deliberate: the app's
 * fasting suggestions reason about a moon date *in the context of the rhythm around it* — a fast
 * is offered on the day after a full moon, and only when that day is already fast-friendly. Move
 * the moons to their own calendar and the suggestion loses the thing it is reasoning about.
 * Sacred is the reading view; this is the planning one.
 *
 * Each day is a button rather than a div even where nothing is planned, because every day can be
 * opened — to plan a fast, or to read why the app thinks what it thinks about that date.
 */
export function RhythmGrid({ days, leadingBlanks, today, onSelect }: RhythmGridProps) {
  return (
    <div>
      <div className="grid grid-cols-7 gap-1.5" aria-hidden="true">
        {WEEKDAYS.map((d, i) => (
          <div key={i} className="pb-1 text-center font-accent text-[10px] text-ink-muted">
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: leadingBlanks }, (_, i) => (
          <div key={`blank-${i}`} />
        ))}

        {days.map((day) => {
          const isToday = day.date === today;
          const label = [
            `${day.dayOfMonth}`,
            PHASE_LABELS[day.block],
            day.fastingPossible ? "fast-friendly" : "a nourish day",
            day.moon === "ekadashi" ? "Ekadashi" : day.moon ? "a moon day" : null,
            day.planned ? "you have a fast planned" : null,
            isToday ? "today" : null,
          ]
            .filter(Boolean)
            .join(", ");

          return (
            <div key={day.date} className="relative aspect-square">
              <button
                type="button"
                onClick={() => onSelect?.(day.date)}
                aria-label={label}
                aria-current={isToday ? "date" : undefined}
                className={`absolute inset-0 flex items-center justify-center rounded-full font-body text-sm text-ink transition-opacity hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
                  isToday
                    ? `bg-surface ring-[1.5px] ${DAY_MARK_RING[day.block]}`
                    : DAY_FILL[day.block]
                }`}
              >
                {day.dayOfMonth}
              </button>

              {/* Ekadashi is filled and a moon day hollow — the same distinction the legend
                  makes, carried by shape rather than by a colour the family doesn't have. */}
              {day.moon && (
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute -bottom-px left-1/2 h-[5px] w-[5px] -translate-x-1/2 rounded-full ${
                    day.moon === "ekadashi"
                      ? DAY_MARK[day.block]
                      : `border ${DAY_MARK_BORDER[day.block]}`
                  }`}
                />
              )}

              {day.planned && !day.moon && (
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute bottom-0 left-1/2 h-[2px] w-3 -translate-x-1/2 rounded-full ${DAY_MARK[day.block]}`}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * What the colours and the marks mean.
 *
 * The four phases are here rather than on the ribbon because this is where there is room for
 * the words — the ribbon has forty pixels for Radiate and this has a whole line. Each phase
 * says whether it is a fasting or a nourishing one, which is the thing the two colour families
 * encode, so somebody who reads the legend once should not need it again.
 *
 * Taken from the same segments the ribbon draws, so the legend can never name a phase the
 * calendar isn't showing.
 */
export function RhythmLegend({ segments }: { segments: { block: PhaseBlockName }[] }) {
  return (
    <div className="mt-5 space-y-3">
      <ul className="flex flex-wrap gap-x-4 gap-y-2 font-body text-xs text-ink">
        {segments.map(({ block }) => (
          <li key={block} className="flex items-center gap-2">
            <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${DAY_FILL[block]}`} />
            {PHASE_LABELS[block]}
            <span className="text-ink-muted">
              {FAST_FRIENDLY.has(block) ? "fast" : "nourish"}
            </span>
          </li>
        ))}
      </ul>
      <ul className="flex flex-wrap gap-x-5 gap-y-2 font-body text-xs text-ink">
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="h-[5px] w-[5px] rounded-full bg-sea" />
          Ekadashi
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="h-[5px] w-[5px] rounded-full border border-sea" />
          Moon day
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="h-[2px] w-3 rounded-full bg-gold" />
          Planned
        </li>
      </ul>
    </div>
  );
}
