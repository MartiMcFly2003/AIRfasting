import type { SVGProps } from "react";
import {
  DryFastIcon,
  PeriodForecastIcon,
  PeriodStartIcon,
  StopIcon,
  WaterFastIcon,
} from "./PhaseIcons";
import { EkadashiDotIcon, MoonDayDotIcon } from "./MoonDot";

/**
 * What the symbols on the calendar mean.
 *
 * The grid carries nine different markers — three moon phases, two period states, two fast
 * types, a refeed stop and a phase-start badge — and until now nothing on screen said what any
 * of them were. You had to already know the method to read your own calendar.
 *
 * The badges here are built the same way as the ones on the day cells (same icon, same ring,
 * same dashed-means-not-yet-real convention) rather than being redrawn at legend size, so the
 * key and the thing it describes cannot drift apart.
 */

type IconComponent = (props: SVGProps<SVGSVGElement>) => React.JSX.Element;

interface Marker {
  Icon: IconComponent;
  /** Tailwind colour class for the glyph. */
  tone: string;
  /** Ring or border class for the badge, mirroring the day cell. */
  badge: string;
  /** Size override. The moons carry no ring and are drawn large on the grid, so they are drawn
   *  large here too rather than shrunk to match the ringed markers. */
  glyph?: string;
  label: string;
}

interface MarkerGroup {
  heading: string;
  markers: Marker[];
}

const GROUPS: MarkerGroup[] = [
  {
    heading: "Fasts",
    markers: [
      {
        Icon: DryFastIcon,
        tone: "text-gold",
        badge: "border border-dashed border-gold",
        label: "Air fast planned",
      },
      {
        Icon: DryFastIcon,
        tone: "text-gold",
        badge: "ring-1 ring-gold",
        label: "Air fast done",
      },
      {
        Icon: WaterFastIcon,
        tone: "text-sea",
        badge: "border border-dashed border-sea",
        label: "Water fast",
      },
      {
        Icon: StopIcon,
        tone: "text-coral/80",
        badge: "ring-1 ring-coral/40",
        label: "Refeed — no fasting",
      },
    ],
  },
  {
    heading: "Your cycle",
    markers: [
      {
        Icon: PeriodStartIcon,
        tone: "text-period",
        badge: "ring-1 ring-period",
        label: "Period logged",
      },
      {
        Icon: PeriodForecastIcon,
        tone: "text-period",
        badge: "border border-dashed border-period",
        label: "Period expected — tap to confirm",
      },
    ],
  },
  {
    heading: "The moon",
    markers: [
      // Drawn faint, exactly as an ordinary moon day is on the grid, so the brighter ringed
      // badge below reads as the difference it actually is rather than as a different symbol.
      //
      // New and full moon share one entry because the grid now draws them the same: hollow.
      // The day still says which it is when you tap it, and to a screen reader.
      {
        Icon: MoonDayDotIcon,
        tone: "text-gold opacity-50",
        badge: "",
        glyph: "h-[15px] w-[15px]",
        label: "Moon day — new or full",
      },
      {
        Icon: EkadashiDotIcon,
        tone: "text-gold opacity-50",
        badge: "",
        glyph: "h-[15px] w-[15px]",
        label: "Ekadashi",
      },
      {
        Icon: EkadashiDotIcon,
        tone: "text-gold",
        badge: "ring-1 ring-gold/50",
        glyph: "h-[15px] w-[15px]",
        label: "Brighter, with a ring: a moon day your rhythm allows — tap to plan a fast",
      },
    ],
  },
];

/**
 * Deliberately drawn larger than the 18px marker on the day cell. A key has to be more legible
 * than the thing it explains, and at cell size the difference that carries the most meaning —
 * a dashed ring for a fast you have planned against a solid one for a fast you have done — is
 * invisible. Shape, colour and the dashed/solid convention still match the grid exactly.
 */
function MarkerBadge({ Icon, tone, badge, glyph }: Marker) {
  return (
    <span
      aria-hidden="true"
      className={`flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full bg-obsidian ${badge}`}
    >
      <Icon className={`${glyph ?? "h-[15px] w-[15px]"} ${tone}`} strokeWidth={2} />
    </span>
  );
}

export function MarkerLegend() {
  return (
    <section
      aria-label="What the calendar symbols mean"
      className="w-full max-w-xl rounded-2xl border border-ink/5 bg-surface/50 px-4 py-3"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:gap-6">
        {GROUPS.map((group) => (
          <div key={group.heading} className="min-w-0 flex-1">
            <h2 className="font-accent text-[11px] uppercase tracking-[0.18em] text-ink-faint">
              {group.heading}
            </h2>
            <ul className="mt-1.5 flex flex-col gap-1.5">
              {group.markers.map((marker) => (
                <li key={marker.label} className="flex items-center gap-2">
                  <MarkerBadge {...marker} />
                  <span className="font-body text-[13px] leading-snug text-ink-muted">
                    {marker.label}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {/* The phases sit apart: they are the only thing here that is not a mark on a day. There
          used to be a badge for where one began; the colours do that now, so this says so. */}
      <p className="mt-3 border-t border-ink/5 pt-2.5 font-body text-[13px] leading-snug text-ink-muted">
        A phase begins wherever the colour changes. Warm days are the fast-friendly ones, cool
        days the nourishing ones, and the lighter shade of each pair is the earlier phase.
      </p>
    </section>
  );
}
