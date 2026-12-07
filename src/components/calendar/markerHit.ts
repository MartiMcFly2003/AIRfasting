/**
 * Geometry for the little markers in a calendar day cell.
 *
 * Measured on a 375px phone: the month grid is 343px wide, seven columns with 6px
 * gaps, so a day cell is 43.89px square. A marker is an 18px dot inset 6px from its
 * corner — a 324px² tap target, where WCAG 2.5.8 asks for 24×24 and a thumb wants 44.
 *
 * Two separate problems live in that one cramped square, and they need two separate
 * answers, because they do not occur on the same days.
 *
 * TAP TARGET (`markerHitClass`). The dot is not the place to fix this: it is the
 * calendar's visual language and three of them can share a cell. So the dot stays put
 * and the *button* becomes an invisible rectangle over the bottom strip of the cell,
 * with the dot drawn inside it exactly where it always was. `shared` is for the days
 * where both bottom corners carry their own *button*: the strip is then split at the
 * midline so neither can swallow the other's tap, leaving each about 22×26. Two
 * 24px-wide targets cannot both fit in a 44px cell, so that is as far as geometry
 * goes. The strip is 26px of a 44px cell, so the top of the cell stays free for the
 * drag that plans a fast; buttons must also stop `pointerdown` reaching the cell, or
 * a tap on a dot would start a drag *and* fire the button.
 *
 * CROWDING (`crowded`). Separately, two 18px dots plus their 1px rings need 40px of a
 * 43.89px cell, which leaves 3.89px for both outer margins *and* the gap between —
 * so on a day carrying a period dot and a fast dot they overlapped by 4px and one
 * clipped the other. On those days only, the pair shrinks to 15px at a 4px inset,
 * which opens a 3.9px gap between them. Every cell that was never crowded keeps the
 * 18px dot at 6px exactly as it was.
 *
 * `crowded` counts *any* marker in the opposite corner, decorative ones included,
 * because overlap is about what is drawn. `shared` counts only buttons, because a tap
 * can only be stolen by something tappable. They are deliberately not the same test.
 *
 * Class names are written out in full here rather than assembled from pieces, because
 * Tailwind reads this file as text and never sees a name built at runtime.
 */
export function markerHitClass(corner: "left" | "right", shared: boolean, crowded: boolean): string {
  const base = `absolute bottom-0 z-10 flex h-[26px] cursor-pointer items-end focus:outline-none ${
    shared ? "w-1/2" : "w-full"
  }`;
  if (corner === "left") {
    return crowded ? `${base} left-0 justify-start pb-1 pl-1` : `${base} left-0 justify-start pb-1.5 pl-1.5`;
  }
  return crowded ? `${base} right-0 justify-end pb-1 pr-1` : `${base} right-0 justify-end pb-1.5 pr-1.5`;
}

/** The visible dot. Callers add their own background, ring and icon. */
export function markerDotClass(crowded: boolean): string {
  const size = crowded ? "h-[15px] w-[15px]" : "h-[18px] w-[18px]";
  return `flex ${size} shrink-0 items-center justify-center rounded-full`;
}

/** Hover and focus styling for a dot that sits inside a button, which owns the state. */
export const MARKER_DOT_INTERACTIVE = "transition-transform group-hover:scale-110";

/** Position for a marker that is only drawn, never tapped, so it needs no hit area. */
export function markerSpanClass(corner: "left" | "right", crowded: boolean): string {
  if (corner === "left") {
    return crowded ? "absolute bottom-1 left-1" : "absolute bottom-1.5 left-1.5";
  }
  return crowded ? "absolute bottom-1 right-1" : "absolute bottom-1.5 right-1.5";
}

/** A tap on a marker means the marker, not the cell underneath it. */
export function stopCellPointer(event: { stopPropagation: () => void }): void {
  event.stopPropagation();
}
