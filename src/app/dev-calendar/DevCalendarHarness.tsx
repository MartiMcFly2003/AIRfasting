"use client";

import { useState } from "react";
import { MarkerLegend } from "@/components/calendar/CalendarLegend";
import { MonthCalendar, PhaseLegend } from "@/components/calendar/MonthCalendar";
import { ChangeRhythmDialog } from "@/components/calendar/ChangeRhythmDialog";
import { PlanFastDialog } from "@/components/calendar/FastPlanDialogs";
import { PHASE_LABELS } from "@/lib/calendar";
import { WeeklyRhythmCalendar } from "@/components/calendar/WeeklyRhythmCalendar";
import { TodayScreen } from "@/components/today/TodayScreen";
import type { FastPlan } from "@/lib/calendar/fast-plans";
import {
  moonCalendarMoonRule,
  moonFastSuggestionFor,
  moonSuggestionNote,
} from "@/lib/calendar/moon-suggestions";
import {
  getMoonSyncDayInfo,
  type MoonAnchors,
} from "@/lib/calendar/protocol2-moon-sync";
import type { ISODate, MoonHighlightType } from "@/lib/calendar/types";

/**
 * December 2026, with the real moon dates for Berlin hardcoded — the ephemeris only runs on
 * the server, and the point of this harness is to need nothing but the browser.
 *
 * January's New Moon is here so December's lunation has a measurable length rather than the
 * fallback, and the Full Moons are here because the blocks now turn on them.
 */
/** The moon calendar’s own rule, with the three-month gate still closed — so the fast is
 *  offered on 9 and 24 December (the days after the New and Full Moons) and Ekadashi is not
 *  offered at all. */
const MOON_RULE = moonCalendarMoonRule(false);

/** A deep fast on Thursday 17 December with a support fast on the Tuesday — so the week shows
 *  prep (Wed 16), deep (Thu 17), nourish (Fri 18) and support days, and the support fast on
 *  Tue 15 does not promote itself to a second deep-fast day. */
const WEEKLY_PLANS: FastPlan[] = [
  {
    id: "deep-1",
    plannedDate: "2026-12-17" as ISODate,
    fastType: "water",
    plannedHours: 24,
    startTime: "18:00",
    isDeepFast: true,
  },
  {
    id: "support-1",
    plannedDate: "2026-12-15" as ISODate,
    fastType: "water",
    plannedHours: 16,
    startTime: "20:00",
    isDeepFast: false,
  },
];

const MOON_ANCHORS: MoonAnchors = {
  newMoons: ["2026-11-09", "2026-12-08", "2027-01-07"] as ISODate[],
  fullMoons: ["2026-11-24", "2026-12-23"] as ISODate[],
};

/** The real highlights for December 2026, so the suggestion logic is exercised on true dates. */
const MOON_HIGHLIGHTS: Partial<Record<ISODate, MoonHighlightType>> = {
  "2026-12-08": "new_moon",
  "2026-12-11": "ekadashi",
  "2026-12-23": "full_moon",
  "2026-12-26": "ekadashi",
};

const YEAR = 2026;
const MONTH = 12;

/** The real Rise food tip, so the men's pathway can be checked against the actual copy rather
 *  than a stand-in that would hide the problem it is here to prove is gone. */
const RISE_FOOD_TIP =
  "Estrogen-supportive foods. Seed cycling: flaxseed + pumpkin seed. Lighter eating around fasting days.";

export function DevCalendarHarness() {
  const [log, setLog] = useState<string[]>([]);
  // No logs at all, so the Air ladder starts at its first step — tap Air in the plan dialog
  // to see it, and the link to step off it.
  const [experienced, setExperienced] = useState(false);
  const [showChangeRhythm, setShowChangeRhythm] = useState(false);
  const [planning, setPlanning] = useState<{ dates: ISODate[]; blockLabel: string; moonNote?: string } | null>(
    null,
  );
  const record = (line: string) => setLog((prev) => [line, ...prev].slice(0, 12));

  const days = Array.from({ length: 31 }, (_, i) => {
    const date = `2026-12-${String(i + 1).padStart(2, "0")}` as ISODate;
    return getMoonSyncDayInfo(date, MOON_ANCHORS);
  });

  return (
    <main className="flex min-h-screen flex-col items-center gap-6 px-6 py-10">
      <h1 className="font-accent text-sm uppercase tracking-[0.2em] text-silver">
        Dev harness — December 2026
      </h1>

      <MonthCalendar
        year={YEAR}
        month={MONTH}
        days={days}
        todayISO="2026-12-08"
        moonHighlights={MOON_HIGHLIGHTS}
        moonSuggestionRule={MOON_RULE}
        onMoonHighlightClick={(date, type) => record(`moonHighlightClick  ${date}  ${type}`)}
        fastPlans={[]}
        fastLogs={[]}
        onPlanFastRange={(dates) => {
          record(`planFastRange       ${dates.join(", ")}`);
          const day = days.find((d) => d.date === dates[0]);
          const suggestion =
            dates.length === 1
              ? moonFastSuggestionFor(dates[0], MOON_HIGHLIGHTS, MOON_RULE, !!day?.fastingPossible, false)
              : null;
          setPlanning({
            dates,
            blockLabel: day ? PHASE_LABELS[day.block] : "",
            moonNote: suggestion ? moonSuggestionNote(suggestion) : undefined,
          });
        }}
        tier="premium"
      />

      {/* The real calendar draws these under the month; the harness renders MonthCalendar on
          its own, so without them a change to a marker could be checked here while the key
          explaining it quietly went stale. */}
      <PhaseLegend />
      <MarkerLegend />

      <h2 className="font-accent text-sm uppercase tracking-[0.2em] text-silver">
        Weekly rhythm — nothing planned
      </h2>
      <WeeklyRhythmCalendar
        year={YEAR}
        month={MONTH}
        days={days.map((d) => d.date)}
        todayISO="2026-12-08"
        moonHighlights={MOON_HIGHLIGHTS}
        onMoonHighlightClick={(date, type) => record(`moonHighlightClick  ${date}  ${type}`)}
        fastPlans={[]}
        fastLogs={[]}
        onDefineDeepFastDay={(date) => record(`defineDeepFastDay   ${date}`)}
        onPlanSupportFast={(date) => record(`planSupportFast     ${date}`)}
        tier="premium"
      />

      <h2 className="font-accent text-sm uppercase tracking-[0.2em] text-silver">
        Weekly rhythm — deep fast Thu 17, support fast Tue 15
      </h2>
      <WeeklyRhythmCalendar
        year={YEAR}
        month={MONTH}
        days={days.map((d) => d.date)}
        todayISO="2026-12-08"
        moonHighlights={MOON_HIGHLIGHTS}
        onMoonHighlightClick={(date, type) => record(`moonHighlightClick  ${date}  ${type}`)}
        fastPlans={WEEKLY_PLANS}
        fastLogs={[]}
        onDefineDeepFastDay={(date) => record(`defineDeepFastDay   ${date}`)}
        onPlanSupportFast={(date) => record(`planSupportFast     ${date}`)}
        tier="premium"
      />

      <section className="w-full max-w-xl">
        <h2 className="font-accent text-xs uppercase tracking-wider text-silver">
          Callbacks fired (newest first)
        </h2>
        <ol className="mt-2 flex flex-col gap-1 font-mono text-xs text-ivory" id="callback-log">
          {log.length === 0 ? (
            <li className="text-silver">nothing yet</li>
          ) : (
            log.map((line, i) => <li key={`${line}-${i}`}>{line}</li>)
          )}
        </ol>
      </section>

      <section className="flex w-full max-w-xl flex-col gap-3">
        <h2 className="font-accent text-xs uppercase tracking-wider text-silver">
          Today — banded track (has a phase)
        </h2>
        <TodayScreen
          userId="dev-harness"
          initialActiveFast={null}
          serverNow={Date.UTC(2026, 11, 9, 9, 0, 0)}
          cyclePhase={{
            block: "inhale",
            cycleDay: 2,
            fastingPossible: true,
            foodGuidance: RISE_FOOD_TIP,
          }}
          nextPlan={null}
          hasFasted={false}
          comingUp={{ date: "2026-12-22", type: "ekadashi" }}
          planIsToday={false}
          durationTip={"Most people start with 16 hours and build from there."}
          firstName={null}
          today={"2026-12-20" as ISODate}
        />
        <h2 className="mt-4 font-accent text-xs uppercase tracking-wider text-silver">
          Today — nourish day: the ring names the day rather than the missing fast
        </h2>
        <TodayScreen
          userId="dev-harness"
          initialActiveFast={null}
          serverNow={Date.UTC(2026, 11, 9, 9, 0, 0)}
          cyclePhase={{
            block: "exhale",
            cycleDay: 24,
            fastingPossible: false,
            foodGuidance: "Root veg, lentils, complex carbs, protein. Sesame + sunflower seeds.",
          }}
          nextPlan={null}
          hasFasted={false}
          comingUp={{ date: "2026-12-22", type: "full_moon" }}
          planIsToday={false}
          durationTip={"Most people start with 16 hours and build from there."}
          firstName={null}
          today={"2026-12-20" as ISODate}
        />
        <h2 className="mt-4 font-accent text-xs uppercase tracking-wider text-silver">
          Today — weekly rhythm / men (no phase): no phase pill, no phase panel, no food tip
        </h2>
        <TodayScreen
          userId="dev-harness"
          initialActiveFast={null}
          serverNow={Date.UTC(2026, 11, 9, 9, 0, 0)}
          cyclePhase={null}
          nextPlan={null}
          hasFasted={false}
          comingUp={null}
          planIsToday={false}
          durationTip={"Most people start with 16 hours and build from there."}
          firstName={null}
          today={"2026-12-20" as ISODate}
        />
      </section>

      <button
        type="button"
        onClick={() => setShowChangeRhythm(true)}
        className="rounded-lg border border-ivory/20 px-4 py-2 font-accent text-sm text-ivory"
      >
        Open “Change fasting rhythm”
      </button>

      {showChangeRhythm && (
        <ChangeRhythmDialog
          currentTrack="moon_sync"
          onChoose={(track) => {
            record(`chooseRhythm        ${track}`);
            setShowChangeRhythm(false);
          }}
          onCancel={() => setShowChangeRhythm(false)}
        />
      )}

      {planning && (
        <PlanFastDialog
          dates={planning.dates}
          blockLabel={planning.blockLabel}
          moonNote={planning.moonNote}
          fastLogs={[]}
          dryFastingExperience={experienced}
          onConfirmExperienced={() => setExperienced(true)}
          // Forced on, so the weekend-clear offer can be seen here at all. In the app it is
          // the weekly rhythm that sets it, where a deep fast really does cost three days.
          offerWeekendClearMove
          onConfirm={(fastType, hours, startTime, dates) => {
            record(`confirmPlan         ${dates.join(", ")}  ${fastType}  ${hours}h  ${startTime}`);
            setPlanning(null);
          }}
          onCancel={() => setPlanning(null)}
        />
      )}
    </main>
  );
}
