import type { PhaseBlockName } from "./types";

/**
 * The four phase names users see: Rise, Bloom, Radiate, Rest — the wording Divya uses in the
 * protocol and in anything written for clients. The PhaseBlockName keys stay `inhale`/`exhale`
 * because those are also content keys in the database (`food_inhale`), so only the display name
 * differs. This is the ONLY place these four words are defined; anything needing them imports
 * from here rather than keeping a copy — three separate copies are how the calendar and the
 * instructions ended up naming the same phases differently.
 *
 * It lives in lib rather than beside the calendar because MonthCalendar is a "use client"
 * module. A server component importing a plain object from one of those does not get the
 * object: it gets a client reference, every lookup is undefined, and nothing warns. The
 * calendar page read `PHASE_LABELS[info.block]` into its standfirst that way and shipped
 * "undefined · Day 12 · Fast-friendly". Nothing here is client-only, so nothing here can
 * repeat it.
 */
export const PHASE_LABELS: Record<PhaseBlockName, string> = {
  inhale: "Rise",
  bloom: "Bloom",
  radiate: "Radiate",
  exhale: "Rest",
};
