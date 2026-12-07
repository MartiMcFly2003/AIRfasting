/**
 * Tap targets for the little markers in a calendar day cell.
 *
 * Measured on a 375px phone: the month grid is 343px wide, seven columns with 6px
 * gaps, so a day cell is 43.9px square. A marker is an 18px dot inset 6px from its
 * corner — a 324px² target, where WCAG 2.5.8 asks for 24×24 and a thumb wants 44.
 *
 * The dots themselves are not the place to fix that. They are the calendar's visual
 * language, three of them can sit in one cell, and the bottom two already overlap by
 * 4px when a day carries both a period dot and a fast dot — growing them makes that
 * worse. So the dot stays 18px and the *button* becomes an invisible rectangle over
 * the bottom strip of the cell, with the dot drawn inside it at the same place it has
 * always been. Nothing moves; the reachable area grows about fourfold.
 *
 * `shared` is for the days where both bottom corners carry their own button. Then the
 * strip is split at the cell midline so neither button can swallow the other's tap,
 * which leaves each one roughly 22×26: past the minimum in height, two pixels short of
 * it in width. Two 24px-wide targets cannot both fit inside a 44px cell, so that is as
 * far as the geometry goes without moving a marker to another corner.
 *
 * The strip is 26px of a 44px cell, so the top half of the cell stays free for the
 * drag that plans a fast. Buttons using this must also stop `pointerdown` from
 * reaching the cell, or a tap on the dot would start a drag *and* fire the button.
 */
export function markerHitClass(corner: "left" | "right", shared: boolean): string {
  return [
    "absolute bottom-0 z-10 flex h-[26px] cursor-pointer items-end focus:outline-none",
    shared ? "w-1/2" : "w-full",
    corner === "left" ? "left-0 justify-start pb-1.5 pl-1.5" : "right-0 justify-end pb-1.5 pr-1.5",
  ].join(" ");
}

/**
 * The visible dot, now a child of the hit rectangle rather than the button itself.
 * Hover and focus styling has to come from the button, hence the `group-` prefixes;
 * callers add their own background, ring and `group-focus-visible:ring-<colour>`.
 */
export const MARKER_DOT_BASE =
  "flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full transition-transform group-hover:scale-110";

/** A tap on a marker means the marker, not the cell underneath it. */
export function stopCellPointer(event: { stopPropagation: () => void }): void {
  event.stopPropagation();
}
