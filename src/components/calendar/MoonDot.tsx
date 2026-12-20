import type { SVGProps } from "react";
import type { MoonHighlightType } from "@/lib/calendar";

/**
 * A sacred date, as a dot.
 *
 * It used to be a drawn glyph filling most of the cell — a sparkle for Ekadashi, a disc or a
 * ring for the moons. At 36-44px on a 44px day that was the loudest thing in the month, which
 * put the lunar calendar in front of the fasting one on a screen whose job is the fasting one.
 * The elaborate signs belong in Sacred, where the lunar month is the subject.
 *
 * Filled for Ekadashi, hollow for a moon day: the same distinction the legend makes, carried
 * by shape rather than by a colour this palette does not have spare. Gold whatever phase it
 * falls in, because the moon is gold in this theme by intent rather than by inheritance.
 *
 * Bottom centre, between the two corner markers rather than over them — a period dot ends at
 * 19px and a fast dot starts at about 25px in a 44px cell, so the middle is the one part of
 * the bottom edge that is always free.
 */
export function MoonDot({ type, dim }: { type: MoonHighlightType; dim: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`block h-[6px] w-[6px] rounded-full transition-transform group-hover:scale-125 ${
        type === "ekadashi" ? "bg-gold" : "border border-gold"
      } ${dim ? "opacity-50" : ""}`}
    />
  );
}

/**
 * The same two marks, as icons, for the legend.
 *
 * The legend draws every mark larger than the grid does — a key has to be more legible than the
 * thing it explains — and its entries are icon components, so these exist rather than scaling
 * the dot above. Filled and hollow must stay in step with MoonDot: change one, change both.
 */
export function MoonDayDotIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 16 16" fill="none" {...props}>
      <circle cx="8" cy="8" r="5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function EkadashiDotIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 16 16" fill="none" {...props}>
      <circle cx="8" cy="8" r="5" fill="currentColor" />
    </svg>
  );
}