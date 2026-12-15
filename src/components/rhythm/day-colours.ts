import type { PhaseBlockName } from "@/lib/calendar";

/**
 * The one map from a phase block to the colour its days are painted.
 *
 * Two families of two rather than four hues: Rise and Radiate are the fast-friendly phases and
 * take the warm pair, Bloom and Rest are the nourishing ones and take the cool pair. The split
 * between fasting and nourishing is what the eye should catch first, and two things can be told
 * apart at a glance where four cannot.
 *
 * Within each family the lighter step is the earlier phase, so the lightness reads as the cycle
 * building rather than as decoration.
 *
 * Tailwind cannot see a class name that is assembled at runtime, so these are complete literals
 * and not `bg-day-${block}`.
 */
export const DAY_FILL: Record<PhaseBlockName, string> = {
  inhale: "bg-day-rise",
  bloom: "bg-day-bloom",
  radiate: "bg-day-radiate",
  exhale: "bg-day-rest",
};

/**
 * The deep companion for anything drawn *on* a day — markers, the today ring, the planned
 * underline. Gold on the warm pair, sea on the cool pair, so a marker always belongs to the
 * family it sits in rather than introducing a third colour.
 */
export const DAY_MARK: Record<PhaseBlockName, string> = {
  inhale: "bg-gold",
  bloom: "bg-sea",
  radiate: "bg-gold",
  exhale: "bg-sea",
};

export const DAY_MARK_RING: Record<PhaseBlockName, string> = {
  inhale: "ring-gold",
  bloom: "ring-sea",
  radiate: "ring-gold",
  exhale: "ring-sea",
};

export const DAY_MARK_BORDER: Record<PhaseBlockName, string> = {
  inhale: "border-gold",
  bloom: "border-sea",
  radiate: "border-gold",
  exhale: "border-sea",
};
