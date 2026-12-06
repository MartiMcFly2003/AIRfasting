import type { CSSProperties } from "react";

/**
 * The halo pill — the app's one big "go" control.
 *
 * It appeared three times, written out in full each time, in two files: "Plan a fast" on
 * Today, "Save and close" and "Keep going" on Fast. Three copies of a five-stop gradient is
 * three chances for them to drift, and they already had — the shadow was the only part all
 * three agreed on.
 *
 * The gradient deliberately stops short of `halo-deep`. The label is 17px semibold, which is
 * not large text by WCAG's reckoning, so every stop it crosses has to clear 4.5:1 on its own;
 * deep gold comes in at 3.62:1. The sweep still runs pearl to gold to sea — it just does not
 * dip as dark in the middle as the mockup's decorative halo does.
 */
export const haloButtonClass =
  "flex min-h-[56px] w-full items-center justify-center rounded-full " +
  "border border-[var(--color-halo-core)] font-accent text-[17px] font-semibold text-ink " +
  "transition-transform active:scale-[0.98]";

export const haloButtonStyle: CSSProperties = {
  background:
    "linear-gradient(110deg, var(--color-halo-core) 0%, var(--color-halo-glow) 26%, " +
    "var(--color-halo-mid) 58%, var(--color-halo-glow) 84%, var(--color-sea-soft) 100%)",
  boxShadow:
    "0 12px 28px color-mix(in srgb, var(--color-halo-deep) 34%, transparent), " +
    "inset 0 1px 0 color-mix(in srgb, var(--color-halo-core) 85%, transparent)",
};
