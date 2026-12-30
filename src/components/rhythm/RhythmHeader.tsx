"use client";

import Image from "next/image";

interface RhythmHeaderProps {
  /** "OCTOBER 2026" — already formatted, because the month label is the caller's business. */
  monthLabel: string;
  title: string;
  /** "Rest · Day 24 · Nourish" — phase, where you are in it, what kind of day it is. */
  standfirst: string;
}

/**
 * The halo as a banner rather than as a page background.
 *
 * The homepage puts content inside the ring; here the ring is pushed to the right and the type
 * sits beside it, because this header has to work above a calendar rather than alone on a screen.
 * The wide crop is used at every width — the image is cropped from the bottom, so the ring stays
 * whole and the sea is what gets lost on a short header.
 *
 * Type sits on the pale sky rather than on the water, which is the lightest part of the frame and
 * where ink reads most comfortably.
 */
export function RhythmHeader({ monthLabel, title, standfirst }: RhythmHeaderProps) {
  return (
    <header className="relative overflow-hidden">
      <Image
        src="/home-hero-wide-v2.jpg"
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover object-[center_30%]"
      />

      <div className="relative px-6 pt-6 pb-10">
        <div className="flex items-baseline justify-between">
          <span className="font-accent text-[11px] tracking-[0.3em] text-ink">AIR</span>
          <span className="font-accent text-[11px] tracking-[0.2em] text-ink-muted">
            {monthLabel}
          </span>
        </div>

        <h1 className="mt-6 font-heading text-[2.75rem] leading-[1.05] text-ink">{title}</h1>
        <p className="mt-1.5 font-body text-base text-ink-muted">{standfirst}</p>
      </div>
    </header>
  );
}

export interface RhythmTab {
  id: string;
  label: string;
}

interface RhythmTabsProps {
  tabs: RhythmTab[];
  active: string;
  onChange: (id: string) => void;
}

/**
 * My rhythm and Sacred.
 *
 * Two tabs rather than two screens, because they are the same month seen twice — one to plan
 * with, one to read. Rendered as a tablist so the arrow keys work, which matters more here than
 * usual: these two are a pair, and a reader who finds one should find the other without hunting.
 */
export function RhythmTabs({ tabs, active, onChange }: RhythmTabsProps) {
  return (
    /* pt-3 is a tap target, not spacing. With padding on the bottom alone the tab was 34px
       tall — under the 44px a thumb wants, and these two sit close together. The underline is
       unmoved: it hangs off the bottom border, which the padding does not touch. */
    <div role="tablist" aria-label="Calendar view" className="flex gap-7 border-b border-line">
      {tabs.map((tab) => {
        const selected = tab.id === active;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={selected}
            onClick={() => onChange(tab.id)}
            className={`-mb-px border-b-2 px-1 pb-3 pt-3 font-accent text-[13px] tracking-[0.12em] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
              selected
                ? "border-ink text-ink"
                : "border-transparent text-ink-faint hover:text-ink-muted"
            }`}
          >
            {tab.label.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}
