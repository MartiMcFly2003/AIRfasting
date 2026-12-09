"use client";

import Link from "next/link";
import { useState } from "react";
import { PHASE_LABELS } from "@/components/calendar/MonthCalendar";
import type { PhaseBlockName } from "@/lib/calendar";
import { fastTypeLabelLower, fastTypeWord, type FastPlan } from "@/lib/calendar/fast-plans";
import { useActiveFast, type ActiveFast } from "@/lib/calendar/use-active-fast";
import { haloButtonClass, haloButtonStyle } from "./haloButton";

export interface TodayScreenProps {
  userId: string;
  /** Seeded from the server so the hero shows a running fast on first paint. */
  initialActiveFast: ActiveFast | null;
  /** The clock the server rendered with — keeps the first client paint identical. */
  serverNow: number;
  /**
   * Where today sits in the cycle or moon calendar, or null on the weekly-rhythm tracks, which
   * have no phases at all.
   *
   * One object rather than four loose props because they are only ever meaningful together.
   * They used to be separate, with a "default to Rise" fallback for the trackless tracks, which
   * meant a man on the weekly rhythm was shown a cycle phase, a cycle day, and Rise's
   * oestrogen-supportive food guidance. Nothing to default to is the honest state, so it is now
   * the representable one.
   */
  cyclePhase: {
    block: PhaseBlockName;
    cycleDay: number;
    fastingPossible: boolean;
    /** Seeded guidance for this phase — what to eat today. */
    foodGuidance: string | null;
  } | null;
  /** The next planned fast still ahead of today, if there is one. */
  nextPlan: FastPlan | null;
  /** True once they have completed at least one fast; stats stay hidden until then. */
  hasFasted: boolean;
}

const PHASE_TEXT: Record<PhaseBlockName, string> = {
  inhale: "text-phase-inhale",
  bloom: "text-phase-bloom",
  radiate: "text-phase-radiate",
  exhale: "text-phase-exhale",
};
const PHASE_DOT: Record<PhaseBlockName, string> = {
  inhale: "bg-phase-inhale",
  bloom: "bg-phase-bloom",
  radiate: "bg-phase-radiate",
  exhale: "bg-phase-exhale",
};
/** One line on what the phase is for. Fasting guidance comes from fastingPossible, not here. */
const PHASE_INTENT: Record<PhaseBlockName, string> = {
  inhale: "Energy is returning. A good window to fast.",
  bloom: "Building up. Nourish rather than restrict.",
  radiate: "Your strongest days. Fasting is well supported.",
  exhale: "Winding down. Warmth, rest, and no fasting.",
};

function greeting(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function formatDay(isoDate: string): string {
  const parsed = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed)) return isoDate;
  // "Sun 18 Oct" — never the ISO form, which reads as a database field rather than a date.
  return new Date(parsed).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

function elapsedParts(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    h: Math.floor(total / 3600),
    m: Math.floor((total % 3600) / 60),
    s: total % 60,
  };
}

/** The ring. Idle it holds the next fast; running it fills toward the goal. */
function Ring({ children, progress }: { children: React.ReactNode; progress: number | null }) {
  const r = 80;
  const circumference = 2 * Math.PI * r;
  return (
    <div className="relative h-[184px] w-[184px]">
      <div
        aria-hidden="true"
        className="absolute -inset-6 rounded-full"
        style={{
          background:
            "radial-gradient(circle at 50% 30%, var(--color-halo-core) 0%, color-mix(in srgb, var(--color-halo-glow) 90%, transparent) 26%, color-mix(in srgb, var(--color-halo-mid) 45%, transparent) 46%, color-mix(in srgb, var(--color-halo-rim) 20%, transparent) 60%, transparent 72%)",
        }}
      />
      <svg viewBox="0 0 184 184" className="relative h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id="airRing" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--color-halo-glow)" />
            <stop offset="0.35" stopColor="var(--color-halo-mid)" />
            <stop offset="0.7" stopColor="var(--color-halo-deep)" />
            <stop offset="1" stopColor="var(--color-sea)" />
          </linearGradient>
          <radialGradient id="airCore" cx="0.5" cy="0.45" r="0.55">
            <stop offset="0" stopColor="var(--color-halo-core)" />
            <stop offset="1" stopColor="var(--color-halo-glow)" />
          </radialGradient>
        </defs>
        <circle cx="92" cy="92" r={r} fill="url(#airCore)" stroke="url(#airRing)" strokeWidth="10" strokeOpacity={progress == null ? 0.55 : 0.25} />
        {progress != null && (
          <circle
            cx="92"
            cy="92"
            r={r}
            fill="none"
            stroke="url(#airRing)"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={`${circumference * Math.min(1, progress)} ${circumference}`}
            transform="rotate(-90 92 92)"
          />
        )}
        <circle cx="92" cy="92" r="64" fill="none" stroke="url(#airRing)" strokeWidth="1" strokeDasharray="2 6" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 px-8 text-center">
        {children}
      </div>
    </div>
  );
}

const RITUALS = [
  { key: "water", name: "Water", unit: "glasses", target: 8, colour: "var(--color-ritual-water)" },
  { key: "sunlight", name: "Sunlight", unit: "minutes", target: 20, colour: "var(--color-ritual-sunlight)" },
  { key: "movement", name: "Move", unit: "done", target: 1, colour: "var(--color-ritual-move)" },
  { key: "breath", name: "Breath", unit: "done", target: 1, colour: "var(--color-ritual-breath)" },
] as const;

/**
 * Daily rituals.
 *
 * PROTOTYPE: these count in component state and are forgotten on reload. There is no table for
 * them, and four new kinds of daily health data is a schema decision and an Article 9 privacy
 * decision, not something to slip in behind a row of pretty rings. The row is here so the
 * screen can be judged whole; the storage waits on that call.
 */
function Rituals() {
  const [counts, setCounts] = useState<Record<string, number>>({});

  return (
    <section aria-label="Daily rituals">
      <h2 className="mb-2.5 font-accent text-xs font-semibold uppercase tracking-[0.2em] text-ink-faint">
        Daily rituals · tap to log
      </h2>
      <ul className="grid grid-cols-4 gap-2.5">
        {RITUALS.map((ritual) => {
          const count = counts[ritual.key] ?? 0;
          const progress = Math.min(1, count / ritual.target);
          const circumference = 2 * Math.PI * 22;
          const done = ritual.target === 1;
          return (
            <li key={ritual.key}>
              <button
                type="button"
                onClick={() =>
                  setCounts((c) => ({
                    ...c,
                    [ritual.key]: done ? (count ? 0 : 1) : Math.min(ritual.target, count + 1),
                  }))
                }
                aria-label={
                  done
                    ? `${ritual.name}: ${count ? "done today" : "not yet"}. Tap to change.`
                    : `${ritual.name}: ${count} of ${ritual.target} ${ritual.unit}. Tap to add one.`
                }
                className="flex min-h-[94px] w-full flex-col items-center gap-1.5 rounded-[22px] border border-line bg-surface px-1 py-3 transition-transform active:scale-95"
              >
                <svg width="52" height="52" viewBox="0 0 52 52" aria-hidden="true">
                  <circle cx="26" cy="26" r="22" fill="var(--color-halo-core)" stroke="var(--color-halo-track)" strokeWidth="5" />
                  <circle
                    cx="26"
                    cy="26"
                    r="22"
                    fill="none"
                    stroke={ritual.colour}
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={`${circumference * progress} ${circumference}`}
                    transform="rotate(-90 26 26)"
                  />
                </svg>
                <span className="font-accent text-sm font-bold tabular-nums text-ink">
                  {done ? (count ? "Done" : "—") : `${count}/${ritual.target}`}
                </span>
                <span className="font-accent text-xs text-ink-muted">{ritual.name}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function TodayScreen({
  userId,
  initialActiveFast,
  serverNow,
  cyclePhase,
  nextPlan,
  hasFasted,
}: TodayScreenProps) {
  const { activeFast, elapsedMs } = useActiveFast(userId, initialActiveFast, serverNow);
  const hour = new Date().getHours();

  const goalHours = activeFast && nextPlan?.plannedHours ? Number(nextPlan.plannedHours) : 16;
  const progress = activeFast ? elapsedMs / (goalHours * 3600_000) : null;
  const { h, m, s } = elapsedParts(elapsedMs);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6 px-5 pb-28 pt-7">
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="font-body text-base text-ink-muted">{greeting(hour)}</p>
          <h1 className="font-heading text-[26px] tracking-[0.12em] text-ink">Today</h1>
        </div>
        <Link
          href="/calendar"
          className={`flex min-h-[44px] items-center gap-2 rounded-full border border-line bg-surface px-3.5 ${
            cyclePhase ? PHASE_TEXT[cyclePhase.block] : "text-ink-muted"
          }`}
        >
          {cyclePhase && (
            <span className={`h-2.5 w-2.5 rounded-full ${PHASE_DOT[cyclePhase.block]}`} aria-hidden="true" />
          )}
          <span className="font-accent text-sm font-medium">
            {cyclePhase ? `${PHASE_LABELS[cyclePhase.block]} · Day ${cyclePhase.cycleDay}` : "Calendar"}
          </span>
        </Link>
      </header>

      <section
        className="flex flex-col items-center gap-3.5 rounded-[30px] border border-line bg-surface px-5 py-6"
        style={{ boxShadow: "0 16px 40px color-mix(in srgb, var(--color-halo-deep) 16%, transparent)" }}
      >
        <Ring progress={progress}>
          {activeFast ? (
            <>
              <span className="font-accent text-xs uppercase tracking-[0.2em] text-ink-faint">
                Elapsed
              </span>
              <span className="font-accent text-[30px] font-bold leading-none tabular-nums text-ink">
                {String(h).padStart(2, "0")}:{String(m).padStart(2, "0")}:{String(s).padStart(2, "0")}
              </span>
              <span className="font-body text-sm text-ink-muted">
                {fastTypeLabelLower(activeFast.fastType)}
              </span>
            </>
          ) : (
            <>
              <span className="font-accent text-xs uppercase tracking-[0.2em] text-ink-faint">
                {nextPlan ? "Ready" : "No fast planned"}
              </span>
              <span className="font-heading text-[36px] leading-none text-ink">
                {nextPlan?.plannedHours ? `${Number(nextPlan.plannedHours)}h` : "—"}
              </span>
              <span className="font-body text-sm text-ink-muted">
                {nextPlan ? fastTypeLabelLower(nextPlan.fastType) : "plan one when you're ready"}
              </span>
            </>
          )}
        </Ring>

        <Link
          href={activeFast ? "/fast" : "/calendar"}
          className={haloButtonClass}
          style={haloButtonStyle}
        >
          {activeFast ? "Enter the fast" : nextPlan ? "Go to your plan" : "Plan a fast"}
        </Link>

        {!activeFast && nextPlan && (
          <p className="font-body text-sm text-ink-muted">
            Next planned:{" "}
            <span className="font-medium text-ink">
              {formatDay(nextPlan.plannedDate)}
              {nextPlan.plannedHours ? ` · ${Number(nextPlan.plannedHours)}h ${fastTypeWord(nextPlan.fastType)}` : ""}
            </span>
          </p>
        )}
      </section>

      <Rituals />

      {/* No phase, no panel. The weekly-rhythm tracks need their own three tips — deep-fast,
          support and nourish — which Divya is writing; until they exist, showing nothing beats
          showing a cycle's guidance to someone who hasn't got one. */}
      {cyclePhase && (
        <section className="rounded-[22px] border border-line bg-surface p-4">
          <h2 className={`font-accent text-xs font-semibold uppercase tracking-[0.2em] ${PHASE_TEXT[cyclePhase.block]}`}>
            {PHASE_LABELS[cyclePhase.block]} ·{" "}
            {cyclePhase.fastingPossible ? "fasting supported" : "nourish day"}
          </h2>
          <p className="mt-2.5 font-body text-base leading-relaxed text-ink">
            {PHASE_INTENT[cyclePhase.block]}
          </p>
          {cyclePhase.foodGuidance && (
            <p className="mt-2.5 font-body text-base leading-relaxed text-ink-muted">
              {cyclePhase.foodGuidance}
            </p>
          )}
        </section>
      )}

      <section className="rounded-[22px] border border-sun/35 bg-sun/10 p-4">
        <h2 className="font-accent text-xs font-semibold uppercase tracking-[0.2em] text-ink-faint">
          AIR Coach
        </h2>
        <p className="mt-2 font-heading text-[17px] leading-snug text-ink">
          {!cyclePhase
            ? "Want help choosing a fast length?"
            : cyclePhase.fastingPossible
              ? "Your body is in a fasting-friendly phase. Want help choosing a length?"
              : "This is a nourish phase. Curious why fasting is not advised today?"}
        </p>
        <p className="mt-2.5 font-accent text-sm font-semibold text-ink-faint">Coming soon</p>
      </section>

      {hasFasted && (
        <Link
          href="/settings"
          className="flex min-h-[44px] items-center justify-center font-accent text-sm text-ink-muted underline-offset-4 hover:underline"
        >
          See your fasting history
        </Link>
      )}
    </div>
  );
}
