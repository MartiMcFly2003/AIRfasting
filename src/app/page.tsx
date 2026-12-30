import { getImageProps } from "next/image";
import Link from "next/link";
import { PHASE_ICONS } from "@/components/calendar/PhaseIcons";
import type { PhaseBlockName } from "@/lib/calendar";

const PHASE_PILLS: { block: PhaseBlockName; bg: string }[] = [
  { block: "inhale", bg: "bg-phase-inhale" },
  { block: "bloom", bg: "bg-phase-bloom" },
  { block: "radiate", bg: "bg-phase-radiate" },
  { block: "exhale", bg: "bg-phase-exhale" },
];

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

export default function Home() {
  return (
    <main className="relative flex flex-1 flex-col overflow-hidden">
      <HaloBackdrop />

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
          <div aria-hidden="true" className="flex gap-3">
            {PHASE_PILLS.map(({ block, bg }) => {
              const Icon = PHASE_ICONS[block];
              return (
                <span
                  key={block}
                  className={`flex h-9 w-[60px] items-center justify-center rounded-full ${bg}`}
                >
                  <Icon className="h-5 w-5 text-ground" strokeWidth={1.9} />
                </span>
              );
            })}
          </div>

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
