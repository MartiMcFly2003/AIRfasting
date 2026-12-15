"use client";

import { useMemo, useState } from "react";
import { PHASE_LABELS } from "@/components/calendar/MonthCalendar";
import {
  addDays,
  daysInMonth,
  getPhaseDayInfo,
  isoWeekday,
  toISODate,
  yearMonthOf,
  type ISODate,
  type MoonHighlightType,
  type PhaseBlockName,
} from "@/lib/calendar";
import { AppTabBar } from "./AppTabBar";
import { PhaseRibbon, type RibbonSegment } from "./PhaseRibbon";
import { RhythmGrid, RhythmLegend, type RhythmDay } from "./RhythmGrid";
import { RhythmHeader, RhythmTabs } from "./RhythmHeader";

export interface RhythmScreenProps {
  today: ISODate;
  cycleStartDate: ISODate;
  cycleLength: number;
  moonHighlights: Record<ISODate, MoonHighlightType>;
  plannedDates: ISODate[];
  nextFast: { label: string; detail: string } | null;
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** A row that opens something, used for the two cards under the grid. */
function OpenRow({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <button
      type="button"
      className="flex w-full items-center justify-between gap-4 py-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-gold"
    >
      <span>
        <span className="block font-accent text-[11px] tracking-[0.14em] text-ink-faint">
          {eyebrow.toUpperCase()}
        </span>
        <span className="mt-1 block font-body text-[15px] text-ink">{title}</span>
      </span>
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 shrink-0 text-ink-faint">
        <path
          d="m9 6 6 6-6 6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

export function RhythmScreen({
  today,
  cycleStartDate,
  cycleLength,
  moonHighlights,
  plannedDates,
  nextFast,
}: RhythmScreenProps) {
  const [tab, setTab] = useState("rhythm");

  const month = yearMonthOf(today);
  const planned = useMemo(() => new Set(plannedDates), [plannedDates]);

  const days: RhythmDay[] = useMemo(() => {
    const count = daysInMonth(month);
    return Array.from({ length: count }, (_, i) => {
      const date = toISODate(month, i + 1);
      const info = getPhaseDayInfo(date, "menstrual", { cycleStartDate, cycleLength });
      return {
        date,
        dayOfMonth: i + 1,
        block: info.block,
        fastingPossible: info.fastingPossible,
        moon: moonHighlights[date] ?? null,
        planned: planned.has(date),
      };
    });
  }, [month, cycleStartDate, cycleLength, moonHighlights, planned]);

  const todayInfo = getPhaseDayInfo(today, "menstrual", { cycleStartDate, cycleLength });
  const todayCycleDay = todayInfo.cycleDay;

  // One cycle, walked from its own first day, so the four phases come out once each and in
  // order. Walking the calendar month instead would name Radiate twice in a 31-day month and
  // leave the ribbon describing a month where the reader asked about a cycle.
  const segments: RibbonSegment[] = useMemo(() => {
    const cycleStart = addDays(today, -(todayCycleDay - 1));
    const runs: RibbonSegment[] = [];
    for (let i = 0; i < cycleLength; i += 1) {
      const { block } = getPhaseDayInfo(addDays(cycleStart, i), "menstrual", {
        cycleStartDate,
        cycleLength,
      });
      const last = runs[runs.length - 1];
      if (last && last.block === block) last.days += 1;
      else runs.push({ block, days: 1 });
    }
    return runs;
  }, [today, todayCycleDay, cycleStartDate, cycleLength]);

  const leadingBlanks = isoWeekday(toISODate(month, 1)) - 1;
  const monthLabel = `${MONTHS[month.month - 1]} ${month.year}`.toUpperCase();

  const standfirst = `${PHASE_LABELS[todayInfo.block as PhaseBlockName]} · Day ${
    todayInfo.cycleDay
  } · ${todayInfo.fastingPossible ? "Fast-friendly" : "Nourish"}`;

  return (
    /* Capped and centred rather than fluid. This is a phone screen — the circles are sized by
       the column, so letting it fill a laptop turns the days into saucers and the month into
       something you scroll. On a wide window it sits as a phone-width column, which is also how
       it will be seen once it is installed to a Home Screen. */
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-ground">
      <RhythmHeader monthLabel={monthLabel} title="Your rhythm" standfirst={standfirst} />

      <main className="flex-1 px-6 pt-5 pb-8">
        <RhythmTabs
          tabs={[
            { id: "rhythm", label: "My rhythm" },
            { id: "sacred", label: "Sacred" },
          ]}
          active={tab}
          onChange={setTab}
        />

        {tab === "rhythm" ? (
          <div className="pt-6">
            <PhaseRibbon
              segments={segments}
              current={todayInfo.block}
              cycleDay={todayCycleDay}
              cycleLength={cycleLength}
            />

            <div className="mt-7">
              <RhythmGrid days={days} leadingBlanks={leadingBlanks} today={today} />
            </div>

            <RhythmLegend segments={segments} />

            <div className="mt-7 divide-y divide-line rounded-2xl bg-surface px-5">
              {nextFast && <OpenRow eyebrow="Next fast" title={`${nextFast.label} · ${nextFast.detail}`} />}
              <OpenRow eyebrow="How to break your fast" title="A short, gentle guide" />
            </div>
          </div>
        ) : (
          <div className="pt-6">
            <p className="font-body text-[15px] leading-relaxed text-ink-muted">
              The month&rsquo;s lunar dates in full, Ekadashi explained, and the faith calendar
              when it arrives. This is the reading view &mdash; your own fasting days stay on My
              rhythm, where the app can reason about them together.
            </p>
          </div>
        )}
      </main>

      <AppTabBar active="rhythm" />
    </div>
  );
}
