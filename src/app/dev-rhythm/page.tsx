import { RhythmScreen } from "@/components/rhythm/RhythmScreen";
import type { ISODate, MoonHighlightType } from "@/lib/calendar";

/**
 * The rebuilt calendar, with made-up data and no sign-in.
 *
 * Here rather than behind auth so the screen can be looked at and argued about while it is being
 * designed — the same reason /dev-calendar exists. Nothing real is reachable from it.
 */
export const metadata = { robots: { index: false, follow: false } };

const TODAY = "2026-10-09" as ISODate;

// A cycle that puts the 9th in Rest, so the header and ribbon have something to show.
const CYCLE_START = "2026-09-16" as ISODate;

const MOONS: Record<ISODate, MoonHighlightType> = {
  "2026-10-06": "ekadashi",
  "2026-10-10": "full_moon",
  "2026-10-22": "ekadashi",
  "2026-10-26": "new_moon",
};

export default function DevRhythmPage() {
  return (
    <RhythmScreen
      today={TODAY}
      cycleStartDate={CYCLE_START}
      cycleLength={28}
      moonHighlights={MOONS}
      plannedDates={["2026-10-18" as ISODate]}
      nextFast={{ label: "Sunday 18 Oct", detail: "16h Air" }}
    />
  );
}
