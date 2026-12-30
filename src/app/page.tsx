import { getImageProps } from "next/image";
import Link from "next/link";
import { PHASE_LABELS } from "@/lib/calendar";
import { DAY_FILL } from "@/components/rhythm/day-colours";
import type { PhaseBlockName } from "@/lib/calendar";

/**
 * The four phases, in the colours the app actually paints them.
 *
 * These were the last place the saturated `phase-*` palette and the four phase glyphs were
 * used — neither appears anywhere else now, so someone signing up met four symbols and four
 * colours here and never saw them again. The page was teaching a language the app had
 * dropped.
 *
 * So they borrow `DAY_FILL` and `PHASE_LABELS` rather than keeping their own copies, which is
 * what let them drift out of step in the first place. The two warm chips are the fast-friendly
 * phases and the two cool ones the nourishing phases, the same pairing the calendar shows.
 *
 * The labels are ink, not the gold and sea the calendar marks days with. Those carry a dot or
 * a ring at 3:1, but as words on these grounds they come to 4.44, 3.58 and 4.43 — under the
 * 4.5 a label needs. Ink is 7.41 to 9.52 across the four.
 */
const PHASE_PILLS: PhaseBlockName[] = ["inhale", "bloom", "radiate", "exhale"];

/**
 * The halo, art-directed rather than scaled.
 *
 * Two crops of the same scene, and the difference is where the ring sits: centred on the wide
 * one, high on the tall one with the sea beneath it. One image stretched across both shapes
 * would put the ring half out of frame on a phone, which is the whole picture.
 *
 * `getImageProps` inside a `<picture>` is Next's own pattern for this — a plain pair of
 * `<Image>` elements toggled by `md:hidden` would still fetch both, and this is the first
 * image on the first screen anybody sees.
 */
function HaloBackdrop() {
  // Empty alt on purpose: the page says what it is in words, and the ring is atmosphere. A
  // description here would be read aloud before the name of the app.
  const common = { alt: "", sizes: "100vw", priority: true };
  const {
    props: { srcSet: wide },
  } = getImageProps({ ...common, width: 1920, height: 1080, src: "/home-hero-wide-v2.jpg" });
  const {
    props: { srcSet: portrait, ...rest },
  } = getImageProps({ ...common, width: 923, height: 2000, src: "/home-hero-portrait-v2.jpg" });

  return (
    <picture>
      <source media="(min-width: 768px)" srcSet={wide} />
      {/* object-top on the tall crop so a short window takes its loss from the sea at the
          bottom rather than cutting the top off the ring. */}
      <img
        {...rest}
        alt=""
        srcSet={portrait}
        className="absolute inset-0 h-full w-full object-cover object-top md:object-center"
      />
    </picture>
  );
}

/**
 * Ripples for the lower half, where the photograph has none.
 *
 * Three bands rather than one even field, because a flat repeat reads as stripes and water
 * does not: on a real surface the ripples crowd together towards the horizon and open out as
 * they come towards you. Each band keeps the same crossing pair of gradients — the technique
 * and the soft-light blend are Divya's, from the website's `.lg-water` — and only the period
 * and the strength change down the screen.
 *
 * Masked to start below the horizon and ease off before the very bottom, so it never runs
 * under the buttons at full strength. It sits above the backdrop and below the content, which
 * is why the text over it stays perfectly crisp.
 */
/*
 * Near the horizon the ripples are catching the light, so they are white and blended with
 * soft-light, as on the website. Further down they cannot be: soft-light does almost nothing
 * over a near-white ground, and the foot of this photograph is pale haze. What shows there is
 * the trough rather than the crest, so the lower bands are a deep teal multiplied in — the
 * shadow side of the same ripple.
 *
 * The two dark bands overlap, and the tagline and the buttons sit in that overlap. At full
 * strength a trough from each could land together and take the tagline to 4.25:1 and the Log
 * in pill to 4.17:1, under the 4.5 floor this app keeps. Their peaks multiplied together stay
 * at or under 0.10, which holds the worst case at 4.8.
 *
 * Every stop is a fraction of the water rather than of the screen. The horizon sits at 61% of
 * the tall crop and 74% of the wide one, so stops measured from the top of the screen would
 * paint ripples across the sky on a laptop — which is exactly what they did. `--sea` carries
 * the horizon and each band is placed between it and the bottom edge.
 */
const SEA = "40,67,70";
const WATER_BANDS = [
  { at: [0, 0.08, 0.4, 0.52], period: 7, alpha: 0.5, opacity: 0.5, rgb: "255,255,255", blend: "soft-light" },
  { at: [0.34, 0.46, 0.76, 0.86], period: 13, alpha: 0.11, opacity: 0.5, rgb: SEA, blend: "multiply" },
  { at: [0.68, 0.82, 0.97, 1], period: 22, alpha: 0.09, opacity: 0.5, rgb: SEA, blend: "multiply" },
];

function WaterShimmer() {
  // Reads as: start at the horizon, and travel this fraction of the way from it to the foot.
  const down = (f: number) => `calc(var(--sea) + ${f} * (100% - var(--sea)))`;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 [--sea:61%] md:[--sea:74%]">
      {WATER_BANDS.map((b, i) => {
        const [a0, a1, a2, a3] = b.at;
        const mask = `linear-gradient(180deg, transparent ${down(a0)}, #000 ${down(a1)}, #000 ${down(a2)}, transparent ${down(a3)})`;
        const fine = Math.round(b.period * 0.62);
        return (
          <div
            key={b.period}
            className={`hero-water hero-water-${i} absolute inset-0`}
            style={{
              mixBlendMode: b.blend as "soft-light" | "multiply",
              opacity: b.opacity,
              backgroundImage:
                `repeating-linear-gradient(176deg, rgba(${b.rgb},0) 0 ${fine}px, rgba(${b.rgb},${b.alpha}) ${fine + 1}px, rgba(${b.rgb},0) ${b.period}px),` +
                `repeating-linear-gradient(184deg, rgba(${b.rgb},0) 0 ${b.period}px, rgba(${b.rgb},${b.alpha * 0.7}) ${b.period + 1}px, rgba(${b.rgb},0) ${Math.round(b.period * 1.45)}px)`,
              backgroundSize: `100% ${b.period * 5}px, 100% ${Math.round(b.period * 7)}px`,
              WebkitMaskImage: mask,
              maskImage: mask,
            }}
          />
        );
      })}
    </div>
  );
}
export default function Home() {
  return (
    <main className="relative flex flex-1 flex-col overflow-hidden">
      <HaloBackdrop />
      <WaterShimmer />

      {/* The ring is empty inside, and the wordmark is what goes there — only the wordmark.
          The tagline is four lines wide and the ring narrows as it falls, so inside it the
          middle lines break out over the arc on both sides. Below the ring it has the whole
          sea to sit on. On the wide crop the ring is big enough for both, and centring the
          column lands them inside it. */}
      <div className="relative flex flex-1 flex-col items-center px-6 pb-10 text-center md:justify-center md:pb-0">
        {/* Height in vw, not vh, because that is what the ring's position actually follows.
            The backdrop is object-cover from the top and the tall crop is narrower than any
            phone, so it always scales to the viewport's WIDTH: the ring's centre lands at
            0.72 of the width from the top whatever the height is, and a short window loses sea
            from the bottom rather than moving the ring. Twice that, so centring inside this box
            puts the wordmark on it. (Measured off the file, not guessed: ring arcs at y=295 and
            y=1034 of 2000, centre 664 of a 923-wide image.)

            The cap is the only thing holding the other way — it keeps whatever the tagline,
            the phases and the buttons need, so a short window lifts the wordmark a little
            instead of pushing Sign up off the bottom of the screen. */}
        <div className="flex h-[min(143vw,calc(100vh-17rem))] w-full shrink-0 items-center justify-center md:h-auto">
          <h1 className="font-heading text-7xl tracking-wide text-ink sm:text-8xl">AIR</h1>
        </div>

        {/* Full-strength ink, not the muted tone the rest of the app uses for secondary text.
            That tone was chosen against a flat pearl ground; measured against the water it
            comes out at 3.54:1, under the 4.5:1 floor this app does not go below. This is
            7.35:1 on the same pixels. */}
        <p className="mt-6 max-w-sm font-body text-base text-ink md:mt-6 md:max-w-md md:text-lg">
          A cycle-aware fasting calendar &mdash; plan and track fasting days around natural
          cycles and your own body&rsquo;s rhythm, whatever stage of life you&rsquo;re in.
        </p>

        {/* Pushed to the bottom of whatever room is left, so the buttons sit on the pale band
            at the foot of the tall crop instead of floating over the water. */}
        <div className="mt-auto flex flex-col items-center gap-7 pt-10 md:mt-0 md:pt-8">
          <ul aria-label="The four phases of the cycle" className="flex gap-2">
            {PHASE_PILLS.map((block) => (
              <li
                key={block}
                className={`rounded-full px-3.5 py-1.5 font-accent text-xs font-medium tracking-wide text-ink ${DAY_FILL[block]}`}
              >
                {PHASE_LABELS[block]}
              </li>
            ))}
          </ul>

          <div className="flex gap-4">
            <Link
              href="/sign-up"
              className="rounded-full bg-action px-6 py-2.5 font-accent text-sm font-medium text-action-ink transition-opacity hover:opacity-90"
            >
              Sign up
            </Link>
            <Link
              href="/log-in"
              className="rounded-full border border-ink/25 bg-surface/60 px-6 py-2.5 font-accent text-sm text-ink backdrop-blur-sm transition-colors hover:bg-surface"
            >
              Log in
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
