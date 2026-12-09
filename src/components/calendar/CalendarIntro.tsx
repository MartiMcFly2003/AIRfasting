"use client";

import { useState } from "react";
import type { PhaseBlockName } from "@/lib/calendar";
import { DialogShell } from "./DialogPrimitives";
import { PHASE_LABELS } from "./MonthCalendar";
import {
  DryFastIcon,
  PeriodStartIcon,
  WaterFastIcon,
} from "./PhaseIcons";
import { FullMoonIcon } from "./MoonIcons";

/**
 * Three screens, shown once, the first time somebody opens the calendar.
 *
 * Under a third of everyone who ever signed up planned a single fast. The calendar was the
 * front door, and it opened onto a coloured grid that assumes you already know the method: no
 * screen anywhere said that the colours are phases, that two of the four are the ones to fast
 * in, or that a fast is something you tap a day to plan rather than something the app does to
 * you. This says those three things and then gets out of the way.
 *
 * It is not onboarding and asks for nothing. Every screen can be skipped, and skipping counts
 * as having seen it — a person who closes an introduction has told you what they think of it.
 */

export type CalendarIntroVariant = "banded" | "weekly";

interface Slide {
  title: string;
  body: string;
  figure: React.ReactNode;
}

// Names come from PHASE_LABELS, never a local copy: this figure is the first time anybody sees
// the four phases, so it is the last place that should be able to call them something else.
const PHASE_SWATCHES: { block: PhaseBlockName; descriptor: string }[] = [
  { block: "inhale", descriptor: "fast-friendly" },
  { block: "bloom", descriptor: "nourish" },
  { block: "radiate", descriptor: "fast-friendly" },
  { block: "exhale", descriptor: "nourish" },
];

const PHASE_SWATCH_BG: Record<PhaseBlockName, string> = {
  inhale: "bg-phase-inhale",
  bloom: "bg-phase-bloom",
  radiate: "bg-phase-radiate",
  exhale: "bg-phase-exhale",
};

function PhasesFigure() {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
      {PHASE_SWATCHES.map(({ block, descriptor }) => (
        <div key={block} className="flex items-center gap-2.5">
          <span className={`h-7 w-7 shrink-0 rounded-lg ${PHASE_SWATCH_BG[block]}`} />
          <span className="min-w-0 font-body text-[13px] leading-tight text-ink">
            {PHASE_LABELS[block]}
            <span className="block text-ink-muted">{descriptor}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

function WeekFigure() {
  // Three day types, in the colours the weekly grid actually draws them: the deeper fast, the
  // nourish day that follows it, and the support days around both. The figure used to show
  // only the fasting day against a neutral week, which left two of the sentence's three
  // ideas with nothing to point at.
  const days: { letter: string; tone: string }[] = [
    { letter: "M", tone: "bg-gold-soft/45" },
    { letter: "T", tone: "bg-gold-soft/45" },
    { letter: "W", tone: "bg-action" },
    { letter: "T", tone: "bg-ink/20" },
    { letter: "F", tone: "bg-gold-soft/45" },
    { letter: "S", tone: "bg-gold-soft/45" },
    { letter: "S", tone: "bg-gold-soft/45" },
  ];
  return (
    <div>
      <div className="flex items-end justify-between gap-1.5">
        {days.map(({ letter, tone }, i) => (
          <div key={i} className="flex flex-1 flex-col items-center gap-1.5">
            <span className={`h-9 w-full rounded-lg ${tone}`} />
            <span className="font-accent text-[11px] text-ink-muted">{letter}</span>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1.5 font-accent text-[11px] text-ink-muted">
        {[
          { tone: "bg-action", label: "Deep fast" },
          { tone: "bg-ink/20", label: "Nourish" },
          { tone: "bg-gold-soft/45", label: "Support" },
        ].map(({ tone, label }) => (
          <span key={label} className="flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-sm ${tone}`} />
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

function PlanFigure() {
  return (
    <div className="flex items-center justify-center gap-5">
      <div className="flex flex-col items-center gap-1.5">
        <span className="flex h-11 w-11 items-center justify-center rounded-full border border-dashed border-gold">
          <DryFastIcon className="h-5 w-5 text-gold" />
        </span>
        <span className="font-accent text-[11px] text-ink-muted">Air</span>
      </div>
      <div className="flex flex-col items-center gap-1.5">
        <span className="flex h-11 w-11 items-center justify-center rounded-full border border-dashed border-sea">
          <WaterFastIcon className="h-5 w-5 text-sea" />
        </span>
        <span className="font-accent text-[11px] text-ink-muted">Water</span>
      </div>
    </div>
  );
}

function SymbolsFigure() {
  return (
    <div className="flex items-center justify-center gap-5">
      {[
        { Icon: FullMoonIcon, tone: "text-gold", ring: "", label: "Moon" },
        { Icon: PeriodStartIcon, tone: "text-period", ring: "ring-1 ring-period", label: "Period" },
        { Icon: DryFastIcon, tone: "text-gold", ring: "border border-dashed border-gold", label: "Planned" },
        { Icon: DryFastIcon, tone: "text-gold", ring: "ring-1 ring-gold", label: "Done" },
      ].map(({ Icon, tone, ring, label }) => (
        <div key={label} className="flex flex-col items-center gap-1.5">
          <span className={`flex h-10 w-10 items-center justify-center rounded-full ${ring}`}>
            <Icon className={`h-5 w-5 ${tone}`} />
          </span>
          <span className="font-accent text-[11px] text-ink-muted">{label}</span>
        </div>
      ))}
    </div>
  );
}

function slidesFor(variant: CalendarIntroVariant): Slide[] {
  const first: Slide =
    variant === "banded"
      ? {
          title: "Your month has four phases",
          body: "The colours are where you are in your cycle. Two of the four are fast-friendly; the other two are for eating well. Nothing is forbidden — the calendar is telling you when fasting tends to feel easiest.",
          figure: <PhasesFigure />,
        }
      : {
          title: "Your week has a rhythm",
          body: "No cycle to follow, so the calendar follows the week instead. You pick one deeper fasting day; the day after it becomes your nourish day, and the others are lighter support days. Once the first feels easy you can add a second.",
          figure: <WeekFigure />,
        };

  return [
    first,
    {
      title: "A fast is something you plan",
      body:
        // The two tracks differ in what is tappable: a banded calendar only opens its
        // fast-friendly days, so "tap any day" would be a promise the grid does not keep.
        (variant === "banded"
          ? "Tap a fast-friendly day to plan one. "
          : "Tap a day to plan one. ") +
        "You choose air — our word for dry fasting, no food or water — or water, when it starts and how long it runs. The app never starts a fast for you.",
      figure: <PlanFigure />,
    },
    {
      title: "The marks tell you what happened",
      body: "A dashed outline is a fast you have planned. A solid ring is one you have done. The droplet is your period, and the moons mark new, full and Ekadashi days. There is a key under the calendar whenever you need it.",
      figure: <SymbolsFigure />,
    },
  ];
}

export interface CalendarIntroProps {
  variant: CalendarIntroVariant;
  /** Called when she finishes the last screen or skips. Either way it is never shown again. */
  onDone: () => void;
}

export function CalendarIntro({ variant, onDone }: CalendarIntroProps) {
  const slides = slidesFor(variant);
  const [index, setIndex] = useState(0);
  const slide = slides[index];
  const isLast = index === slides.length - 1;

  return (
    <DialogShell>
      <div className="flex items-center justify-between">
        <span
          className="font-accent text-[11px] uppercase tracking-[0.18em] text-ink-faint"
          aria-live="polite"
        >
          {index + 1} of {slides.length}
        </span>
        <button
          type="button"
          onClick={onDone}
          className="-mr-2 min-h-11 px-2 font-accent text-sm text-ink-muted hover:text-ink hover:underline"
        >
          Skip
        </button>
      </div>

      <h2 className="mt-2 font-heading text-2xl leading-tight tracking-wide text-ink">
        {slide.title}
      </h2>
      <p className="mt-3 font-body text-[15px] leading-relaxed text-ink-muted">{slide.body}</p>

      <div className="mt-5 rounded-2xl border border-ink/5 bg-surface-sunk px-4 py-4">
        {slide.figure}
      </div>

      <div className="mt-5 flex items-center gap-3">
        {index > 0 && (
          <button
            type="button"
            onClick={() => setIndex(index - 1)}
            className="min-h-11 shrink-0 rounded-full border border-ink/20 px-5 font-accent text-sm text-ink transition-colors hover:bg-ink/5"
          >
            Back
          </button>
        )}
        <button
          type="button"
          onClick={() => (isLast ? onDone() : setIndex(index + 1))}
          className="min-h-11 flex-1 rounded-full bg-action px-4 font-accent text-[15px] font-medium text-action-ink transition-opacity hover:opacity-90"
        >
          {isLast ? "Show me my calendar" : "Next"}
        </button>
      </div>

      {/* Progress dots sit below the buttons rather than above the title: they are feedback on
          where you are, not a control, and putting them in the thumb's path invites a tap that
          does nothing. */}
      <div className="mt-4 flex justify-center gap-1.5" aria-hidden="true">
        {slides.map((_, i) => (
          <span
            key={i}
            className={`h-1.5 rounded-full transition-all ${
              i === index ? "w-5 bg-action" : "w-1.5 bg-ink/15"
            }`}
          />
        ))}
      </div>
    </DialogShell>
  );
}
