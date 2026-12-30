"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CycleHistoryPanel } from "@/components/calendar/CycleHistoryPanel";
import { FastAnalysisPanel } from "@/components/calendar/FastPlanningPanels";
import { DateEntryDialog, MonthEntryDialog } from "@/components/calendar/PeriodLogDialogs";
import { ProgressPanel } from "@/components/calendar/ProgressPanel";
import type { ISODate } from "@/lib/calendar";
import type { FastLog, FastPlan } from "@/lib/calendar/fast-plans";
import { syncNoPeriodMonths } from "@/lib/calendar/persistence/no-period-months";
import { syncPeriodHistory } from "@/lib/calendar/persistence/period-logs";

function todayAsISODate(): ISODate {
  return new Date().toISOString().slice(0, 10) as ISODate;
}

/**
 * The record: what you have fasted, and what your cycle has done.
 *
 * These three panels used to hang below the calendar. Divya's Rhythm screen has none of them —
 * it ends at the grid, a three-item legend and one card — and she is right that they are a
 * different kind of thing. A calendar is for the days ahead; a progress figure and a year of
 * period dates are for looking back, which is not something you do in the same breath.
 *
 * Logging that your period has come is NOT here. That lives on the grid, where tapping the
 * forecast day records it, and it has to: it is the one of these that is about today. What
 * moved is the housekeeping — adding a period you forgot months ago, marking a month that
 * never came, and deleting a mistake.
 *
 * The calendar keeps its own copy of the period history because the whole cycle is computed
 * from it, so a change made here has to reach it. Hence router.refresh() after every write:
 * without it the calendar would go on drawing the phases from the dates it loaded, and the
 * difference would not show until a hard reload.
 */
export function RhythmRecordSection({
  userId,
  tier,
  todayISO,
  showCycleHistory,
  initialPeriodHistory,
  initialNoPeriodMonths,
  fastPlans,
  fastLogs,
}: {
  userId: string;
  tier: "free" | "premium";
  todayISO: ISODate;
  /** The weekly-rhythm and no-cycle tracks have no period history to show. */
  showCycleHistory: boolean;
  initialPeriodHistory: ISODate[];
  initialNoPeriodMonths: ISODate[];
  fastPlans: FastPlan[];
  fastLogs: FastLog[];
}) {
  const router = useRouter();
  const [periodHistory, setPeriodHistory] = useState<ISODate[]>(initialPeriodHistory);
  const [noPeriodMonths, setNoPeriodMonths] = useState<ISODate[]>(initialNoPeriodMonths);
  const [showHistoricDialog, setShowHistoricDialog] = useState(false);
  const [showNoPeriodDialog, setShowNoPeriodDialog] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  function reportSyncError(e: unknown) {
    console.error(e);
    setSyncError(e instanceof Error ? e.message : "Something went wrong saving your change.");
  }

  function changePeriodHistory(nextUnsorted: ISODate[]) {
    // Sorted and deduped in one place, as on the calendar: a historic entry arrives out of
    // order by definition. ISO date strings sort correctly as plain strings.
    const next = [...new Set(nextUnsorted)].sort();
    setSyncError(null);
    setPeriodHistory(next);
    void syncPeriodHistory(userId, periodHistory, next)
      .then(() => router.refresh())
      .catch(reportSyncError);
  }

  function changeNoPeriodMonths(nextUnsorted: ISODate[]) {
    const next = [...new Set(nextUnsorted)].sort();
    setSyncError(null);
    setNoPeriodMonths(next);
    void syncNoPeriodMonths(userId, noPeriodMonths, next)
      .then(() => router.refresh())
      .catch(reportSyncError);
  }

  return (
    <div className="flex w-full max-w-xl flex-col items-center gap-6">
      {tier === "premium" && (
        <ProgressPanel fastLogs={fastLogs} fastPlans={fastPlans} todayISO={todayISO} />
      )}

      <FastAnalysisPanel plans={fastPlans} logs={fastLogs} />

      {showCycleHistory && (
        <CycleHistoryPanel
          periodHistory={periodHistory}
          noPeriodMonths={noPeriodMonths}
          onLogHistoric={() => setShowHistoricDialog(true)}
          onLogNoPeriod={() => setShowNoPeriodDialog(true)}
          onDeletePeriod={(date) => changePeriodHistory(periodHistory.filter((d) => d !== date))}
          onDeleteNoPeriod={(month) => changeNoPeriodMonths(noPeriodMonths.filter((m) => m !== month))}
        />
      )}

      {syncError && (
        <p role="alert" className="font-body text-sm text-rose">
          {syncError}
        </p>
      )}

      {showHistoricDialog && (
        <DateEntryDialog
          title="Log a past period"
          description="Add a period start date you missed logging earlier this year."
          initialDate={todayAsISODate()}
          min={`${new Date().getUTCFullYear()}-01-01`}
          max={todayAsISODate()}
          confirmLabel="Add to history"
          onConfirm={(date) => {
            changePeriodHistory([...periodHistory, date]);
            setShowHistoricDialog(false);
          }}
          onCancel={() => setShowHistoricDialog(false)}
        />
      )}

      {showNoPeriodDialog && (
        <MonthEntryDialog
          title="No period this month"
          description="Record a month where you didn't get a period — useful for irregular or perimenopausal cycles."
          initialMonth={todayAsISODate().slice(0, 7)}
          min={`${new Date().getUTCFullYear()}-01`}
          max={todayAsISODate().slice(0, 7)}
          confirmLabel="Mark as no period"
          onConfirm={(month) => {
            changeNoPeriodMonths([...noPeriodMonths, `${month}-01` as ISODate]);
            setShowNoPeriodDialog(false);
          }}
          onCancel={() => setShowNoPeriodDialog(false)}
          isMonthTaken={(month) => periodHistory.some((date) => date.startsWith(month))}
        />
      )}
    </div>
  );
}
