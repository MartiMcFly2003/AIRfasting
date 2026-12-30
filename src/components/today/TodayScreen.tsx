"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { PHASE_LABELS } from "@/lib/calendar";
import type { ISODate, MoonHighlightType, PhaseBlockName } from "@/lib/calendar";
import { fastTypeLabelLower, fastTypeWord, type FastPlan } from "@/lib/calendar/fast-plans";
import { StartFastDialog } from "@/components/calendar/FastPlanDialogs";
import { PhaseFoodSheet } from "@/components/nutrition/PhaseFoodSheet";
import { foodPanelLine } from "@/lib/nutrition/phase-food";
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
   * estrogen-supportive food guidance. Nothing to default to is the honest state, so it is now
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
  /**
   * The next sacred date ahead of today, whatever track they are on.
   *
   * It sits on this screen as well as in the calendar because it is the one piece of the
   * lunar month that changes what somebody might do tomorrow — and a date you only meet by
   * opening a calendar is a date you meet too late.
   */
  comingUp: { date: string; type: MoonHighlightType } | null;
  /**
   * Whether `nextPlan` falls on today.
   *
   * Decided on the server, where "today" is resolved once against their zone. Working it out
   * in the browser would mean the first paint and the server disagreeing whenever the two
   * clocks sit either side of midnight.
   */
  planIsToday: boolean;
  /** What to call them, or null. Null is the ordinary case and reads fine — see the greeting. */
  firstName: string | null;
  /** Today, resolved once on the server. The food suggestion is drawn from it, so it has to be
   *  the date the server rendered with or the first paint would differ from the second. */
  today: ISODate;
  /** Copy about typical fast lengths, shown inside the start dialog. */
  durationTip: string | null;
}

const MOON_LABELS: Record<MoonHighlightType, string> = {
  new_moon: "New Moon",
  full_moon: "Full Moon",
  ekadashi: "Ekadashi",
};


function greeting(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/** "Friday, 9 October" — the line under the greeting, which is read once and wants words. */
function formatLongDay(date: Date): string {
  return date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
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
      {/* The ring drew its own radial glow until the photograph went behind it. Two halos, one
          painted and one photographed, read as a smudge rather than as light — the picture has a
          real one, so this one goes. */}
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

/**
 * One tappable line: a small label, the thing itself, and a chevron that says it opens.
 *
 * Either a link or a button, because the two rows here go to different kinds of place — the
 * moon to a calendar, the food to a sheet over this screen — and a link that opens a sheet
 * lies to anyone who long-presses it or reads the status bar.
 */
function Row({
  eyebrow,
  href,
  onClick,
  footnote,
  children,
}: {
  eyebrow: string;
  href?: string;
  onClick?: () => void;
  footnote?: string;
  children: React.ReactNode;
}) {
  const inner = (
    <>
      <span>
        <span className="block font-accent text-[11px] uppercase tracking-[0.14em] text-ink-faint">
          {eyebrow}
        </span>
        <span className="mt-1.5 block font-body text-[15px] leading-relaxed text-ink">{children}</span>
        {footnote && (
          <span className="mt-1 block font-body text-xs text-ink-faint">{footnote}</span>
        )}
      </span>
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 shrink-0 text-ink-faint">
        <path d="m9 6 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </>
  );
  const shared = "flex w-full items-center justify-between gap-4 py-3.5 text-left";
  return href ? (
    <Link href={href} className={shared}>
      {inner}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={shared}>
      {inner}
    </button>
  );
}

export function TodayScreen({
  userId,
  initialActiveFast,
  serverNow,
  cyclePhase,
  nextPlan,
  hasFasted,
  comingUp,
  planIsToday,
  firstName,
  today,
  durationTip,
}: TodayScreenProps) {
  const { activeFast, elapsedMs, start, syncError } = useActiveFast(userId, initialActiveFast, serverNow);
  const hour = new Date().getHours();

  // The running fast's own goal, not the next plan's.
  //
  // Reading it off nextPlan meant an unplanned fast — which has no plan to read — fell back to
  // a hard-coded 16 hours and filled the ring against a number nobody chose, while the fasting
  // portal, looking at the very same fast, called it open-ended and drew no progress at all.
  // An open-ended fast now fills nothing here either: the clock runs, the circle waits.
  const goalHours = activeFast?.goalHours ?? null;
  const progress = activeFast && goalHours ? elapsedMs / (goalHours * 3600_000) : null;
  const { h, m, s } = elapsedParts(elapsedMs);
  // A nourish day only overrides the ring when nothing is actually running: somebody who
  // started a fast anyway is shown their fast, not a word telling them they are not doing it.
  const isNourishDay = !activeFast && cyclePhase != null && !cyclePhase.fastingPossible;
  const [foodSheetOpen, setFoodSheetOpen] = useState(false);
  const [startDialogOpen, setStartDialogOpen] = useState(false);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6 px-5 pb-28 pt-7">
      {/* The wordmark and where you are, on one line — the same pair the Rhythm header opens
          with, so the two screens read as one app rather than two. The phase is a label here
          rather than a link: Rhythm is a tap away in the bar below, and a header that is also a
          button invites a tap that leads somewhere you did not ask to go. */}
      <header>
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-accent text-[11px] tracking-[0.3em] text-ink">AIR</span>
          {cyclePhase && (
            <span className="font-accent text-[11px] tracking-[0.2em] text-ink-muted">
              {PHASE_LABELS[cyclePhase.block].toUpperCase()} · DAY {cyclePhase.cycleDay} ·{" "}
              {cyclePhase.fastingPossible ? "FAST" : "NOURISH"}
            </span>
          )}
        </div>
        {/* No name, no comma. "Good morning" is a complete greeting; "Good morning," with
            nothing after it is a bug somebody can see, and a placeholder or an email address
            in its place is worse than the plain line. */}
        <h1 className="mt-5 font-heading text-[2rem] leading-tight text-ink">
          {firstName ? `${greeting(hour)}, ${firstName}` : greeting(hour)}
        </h1>
        <p className="mt-1 font-body text-[15px] text-ink-muted">{formatLongDay(new Date())}</p>
      </header>

      {/* The halo sits behind the ring rather than beside it, so the ring on the screen and the
          ring in the picture are the same object. The photo is cropped to its waterline, which
          is what gives the section a bottom edge without a border drawn across it. */}
      <section className="relative flex flex-col items-center gap-3.5 overflow-hidden rounded-[30px] border border-line px-5 py-7">
        <Image
          src="/home-hero-wide-v2.jpg"
          alt=""
          fill
          priority
          sizes="(min-width: 640px) 576px, 100vw"
          className="object-cover object-[center_42%]"
        />
        <div className="relative flex w-full flex-col items-center gap-3.5">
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
            /* The big word names what the day IS, not what it lacks. "No fast planned" told
               somebody on a rest day that they had failed to do something, when the day was
               never for fasting — Nourish is the instruction, and it is the whole point of a
               cycle-aware app that it can say so. */
            <>
              <span className="font-heading text-[34px] leading-none text-ink">
                {isNourishDay
                  ? "Nourish"
                  : nextPlan?.plannedHours
                    ? `${Number(nextPlan.plannedHours)}h`
                    : "—"}
              </span>
              <span className="font-accent text-[11px] uppercase tracking-[0.2em] text-ink-faint">
                {isNourishDay
                  ? "No fast today"
                  : planIsToday
                    ? "Fast day"
                    : nextPlan
                      ? "Ready"
                      : "No fast planned"}
              </span>
              {!isNourishDay && nextPlan && (
                <span className="font-body text-sm text-ink-muted">
                  {fastTypeLabelLower(nextPlan.fastType)}
                </span>
              )}
            </>
          )}
        </Ring>

        {/* Starting a fast happens here now, not under the calendar.

            The unplanned path is the one that matters: somebody decides at four in the
            afternoon, with nothing in the calendar for today. StartFastDialog takes the type and
            a length, the fast begins with a null planId, and ending it on /fast writes a
            fast_log like any other — which is how it turns up on the rhythm grid without ever
            having been planned there.

            Starting does not navigate. The ring on this screen goes live, which is the same
            thing the tracker under the calendar used to do; being thrown onto another screen
            the instant you commit is a worse answer than watching it start. */}
        {activeFast ? (
          <Link href="/fast" className={haloButtonClass} style={haloButtonStyle}>
            Enter the fast
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (planIsToday && nextPlan) {
                void start(
                  nextPlan.fastType,
                  nextPlan.id,
                  nextPlan.plannedHours ? Number(nextPlan.plannedHours) : null,
                );
              } else {
                setStartDialogOpen(true);
              }
            }}
            className={haloButtonClass}
            style={haloButtonStyle}
          >
            {planIsToday ? "Get on AIR" : "Start a fast"}
          </button>
        )}

          {!activeFast && !nextPlan && (
            <Link
              href="/calendar"
              className="rounded-full bg-surface/70 px-3.5 py-1 font-body text-sm text-ink-muted backdrop-blur-sm"
            >
              Or plan one on Rhythm
            </Link>
          )}

          {syncError && (
            <p role="alert" className="rounded-full bg-surface/70 px-3.5 py-1 font-body text-sm text-rose backdrop-blur-sm">
              {syncError}
            </p>
          )}

          {!activeFast && nextPlan && (
            <p className="rounded-full bg-surface/70 px-3.5 py-1 font-body text-sm text-ink-muted backdrop-blur-sm">
              Next planned:{" "}
              <span className="font-medium text-ink">
                {formatDay(nextPlan.plannedDate)}
                {nextPlan.plannedHours ? ` · ${Number(nextPlan.plannedHours)}h ${fastTypeWord(nextPlan.fastType)}` : ""}
              </span>
            </p>
          )}
        </div>
      </section>

      {startDialogOpen && (
        <StartFastDialog
          durationTip={durationTip ?? undefined}
          onConfirm={(fastType, hours) => {
            void start(fastType, null, hours);
            setStartDialogOpen(false);
          }}
          onCancel={() => setStartDialogOpen(false)}
        />
      )}

      <Rituals />

      {/* No phase, no panel. The weekly-rhythm tracks need their own three tips — deep-fast,
          support and nourish — which Divya is writing; until they exist, showing nothing beats
          showing a cycle's guidance to someone who hasn't got one. */}
      {/* Two rows rather than one panel. They answer different questions — what is coming, and
          what to eat — and a single card headed with the phase name made both look like
          footnotes to the phase rather than the things somebody opened the app for. */}
      {(comingUp || cyclePhase) && (
        <section className="divide-y divide-line rounded-[22px] border border-line bg-surface px-4">
          {comingUp && (
            <Row eyebrow="Coming up" href="/calendar">
              <span className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={`h-[7px] w-[7px] shrink-0 rounded-full ${
                    comingUp.type === "ekadashi" ? "bg-gold" : "border border-gold"
                  }`}
                />
                {MOON_LABELS[comingUp.type]} · {formatDay(comingUp.date)}
              </span>
            </Row>
          )}
          {cyclePhase && (
            <Row
              eyebrow="Today&rsquo;s nourishment"
              onClick={() => setFoodSheetOpen(true)}
              footnote="Tap for more"
            >
              {foodPanelLine(cyclePhase.block, today)}
            </Row>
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

      {foodSheetOpen && cyclePhase && (
        <PhaseFoodSheet block={cyclePhase.block} onClose={() => setFoodSheetOpen(false)} />
      )}
    </div>
  );
}
