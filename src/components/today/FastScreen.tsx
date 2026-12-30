"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { fastTypeWord, type FastLog, type FastType } from "@/lib/calendar/fast-plans";
import { insertFastLog } from "@/lib/calendar/persistence/fast-logs";
import { useActiveFast, type ActiveFast } from "@/lib/calendar/use-active-fast";
import { MAX_PLANNABLE_FAST_HOURS } from "@/lib/calendar/refeed";
import { haloButtonClass, haloButtonStyle } from "./haloButton";

export interface FastScreenProps {
  userId: string;
  /** What the server already knew was running, so the screen opens on it rather than on a
   *  flash of "no fast running" in front of somebody who is fasting. */
  initialActiveFast: ActiveFast | null;
  /** The clock the server rendered with — keeps the first client paint identical. */
  serverNow: number;
}

/**
 * The fasting stages, as the coach defined them.
 *
 * These are a clinical claim and not mine to invent — the thresholds are transcribed from the
 * coach's own design, and the screen says "approximate" next to them because when a body
 * crosses each one depends on sleep, the last meal and the person.
 *
 * They differ by fast type: an air fast, with no water either, moves through the stages
 * faster than a water fast does. One set applied to both — which is what this was — told an
 * air faster at hour 13 that they were burning fat when the coach's design puts them in
 * autophagy. The same screen, lying to half the people reading it.
 */
const STAGES_BY_TYPE: Record<FastType, readonly { label: string; from: number; to: number }[]> = {
  dry: [
    { label: "Glucose", from: 0, to: 8 },
    { label: "Fat burn", from: 8, to: 12 },
    { label: "Autophagy", from: 12, to: 24 },
    { label: "Renewal", from: 24, to: 36 },
  ],
  water: [
    { label: "Glucose", from: 0, to: 12 },
    { label: "Fat burn", from: 12, to: 17 },
    { label: "Autophagy", from: 17, to: 24 },
    { label: "Renewal", from: 24, to: 36 },
  ],
};

const MOODS = ["Light", "Clear", "Tired", "Hungry"] as const;

function clock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** "11h 42m" — for prose, where a ticking clock would be noise. */
function human(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 60000));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}

/** "12 Nov, 14:15" — a weekday alone cannot place a fast that began weeks back. */
function dateAndTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

/** A <input type="datetime-local"> wants local wall-clock, not an ISO instant. */
function toLocalInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "25 days" — the scale that makes a forgotten timer obvious at a glance. */
function humanDays(ms: number): string {
  const days = Math.floor(ms / 86_400_000);
  const hours = Math.round((ms % 86_400_000) / 3_600_000);
  if (days === 0) return human(ms);
  return `${days} day${days === 1 ? "" : "s"}${hours ? ` and ${hours}h` : ""}`;
}

function timeOfDay(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-GB", { weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false });
}

export function FastScreen({ userId, initialActiveFast, serverNow }: FastScreenProps) {
  const router = useRouter();
  const { activeFast, stop, elapsedMs, syncError } = useActiveFast(userId, initialActiveFast, serverNow);
  const [step, setStep] = useState<"running" | "confirming" | "summary">("running");
  const [ended, setEnded] = useState<{ ms: number; startedAt: string } | null>(null);
  const [mood, setMood] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [discarded, setDiscarded] = useState(false);
  /** Set when they say they stopped earlier — the wall-clock they give us. */
  const [correctedEnd, setCorrectedEnd] = useState<string | null>(null);

  if (discarded) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 px-5 pb-28 pt-16 text-center">
        <h1 className="font-heading text-[26px] text-ink">Timer discarded</h1>
        <p className="font-body text-base text-ink-muted">
          Nothing was logged, so your calendar is untouched.
        </p>
        <button
          type="button"
          onClick={() => router.push("/today")}
          className="mt-2 flex min-h-[54px] w-full items-center justify-center rounded-full border border-line bg-surface font-accent text-base font-semibold text-ink disabled:opacity-50"
        >
          Back to Today
        </button>
      </div>
    );
  }

  // Nothing running and nothing just finished: this screen has no subject.
  if (!activeFast && !ended) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 px-5 pb-28 pt-16 text-center">
        <h1 className="font-heading text-[26px] text-ink">No fast running</h1>
        <p className="font-body text-base text-ink-muted">Start one from Today.</p>
        <button
          type="button"
          onClick={() => router.push("/today")}
          className="mt-2 flex min-h-[54px] w-full items-center justify-center rounded-full border border-line bg-surface font-accent text-base font-semibold text-ink"
        >
          Back to Today
        </button>
      </div>
    );
  }

  const hours = elapsedMs / 3_600_000;
  const goal = activeFast?.goalHours ?? null;
  const progress = goal ? Math.min(1, hours / goal) : null;
  const remainingMs = goal ? goal * 3_600_000 - elapsedMs : 0;
  /** Past what anyone can plan, so more likely a timer nobody stopped than a fast anyone took. */
  const runaway = elapsedMs > MAX_PLANNABLE_FAST_HOURS * 3_600_000;

  /**
   * @param endedAtOverride when they have told us the timer kept running after they stopped.
   *        Everything downstream follows it — the log, the summary, and the refeed window the
   *        calendar draws from that log — so a corrected fast is recorded as what happened
   *        rather than as what the timer said.
   */
  async function handleEnd(endedAtOverride?: Date) {
    setError(null);
    setSaving(true);
    const stopped = await stop();
    if (!stopped) {
      setSaving(false);
      return;
    }
    const endedAt = endedAtOverride ?? new Date();
    const startedMs = Date.parse(stopped.startedAt);
    const actualMinutes = Math.max(1, Math.round((endedAt.getTime() - startedMs) / 60000));

    const log: FastLog = {
      id: crypto.randomUUID(),
      planId: stopped.planId,
      loggedDate: stopped.startedAt.slice(0, 10) as FastLog["loggedDate"],
      fastType: stopped.fastType,
      plannedHours: stopped.goalHours ?? null,
      actualMinutes,
      startedAt: stopped.startedAt,
      endedAt: endedAt.toISOString(),
    };

    try {
      await insertFastLog(userId, log);
      // The rhythm grid draws from fast_logs, which it read on the server. Without this the
      // router can serve its cached payload for another half minute, so a fast finished here
      // — an unplanned one especially, which exists nowhere else — would be missing from the
      // calendar of somebody who went straight there to look for it.
      router.refresh();
    } catch (caught) {
      // The fast is already stopped; refusing to move on would strand them on a dead timer.
      // Say so, keep the summary, and let them close it.
      setError((caught as Error).message);
    }
    setEnded({ ms: endedAt.getTime() - startedMs, startedAt: stopped.startedAt });
    setSaving(false);
    setStep("summary");
  }

  /**
   * Throw the timer away without writing a log.
   *
   * The right outcome for a fast nobody took: there is nothing to record, and recording it
   * anyway is precisely what shut the calendar for a month and a half. Deliberately not the
   * same as ending a fast — no log, no summary, and so no refeed window either.
   */
  async function handleDiscard() {
    setError(null);
    setSaving(true);
    await stop();
    setSaving(false);
    setDiscarded(true);
  }

  // ── the close ──────────────────────────────────────────────────────────
  if (step === "summary" && ended) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-5 pb-28 pt-10">
        <div className="flex flex-col items-center gap-2 text-center">
          <h1 className="font-heading text-[27px] text-ink">Beautifully done.</h1>
          <p className="font-body text-base text-ink-muted">
            {human(ended.ms)} fasted. How do you feel?
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {MOODS.map((label) => (
            <button
              key={label}
              type="button"
              onClick={() => setMood(mood === label ? null : label)}
              aria-pressed={mood === label}
              className={`min-h-[48px] rounded-2xl border font-accent text-base ${
                mood === label
                  ? "border-ink bg-sun/15 font-semibold text-ink"
                  : "border-line bg-surface text-ink-muted"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div>
          <label
            htmlFor="fastnote"
            className="font-accent text-xs font-semibold uppercase tracking-[0.2em] text-ink-faint"
          >
            Note to self (optional)
          </label>
          <textarea
            id="fastnote"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            className="mt-2 w-full rounded-2xl border border-line bg-surface-sunk p-3 font-body text-base text-ink placeholder:text-ink-faint"
            placeholder="Slept badly, still felt fine by hour 12…"
          />
        </div>

        <div className="rounded-2xl border border-sky/35 bg-sky/10 p-4">
          <h2 className="font-accent text-xs font-semibold uppercase tracking-[0.2em] text-ink-faint">
            Break gently
          </h2>
          <p className="mt-2 font-body text-base leading-relaxed text-ink">
            Warm water first, then a small, soft meal. Bone broth or steamed vegetables work well.
          </p>
        </div>

        {(error || syncError) && (
          <p className="font-accent text-sm text-alert">
            Your fast ended, but saving it failed — {error ?? syncError}
          </p>
        )}

        <button
          type="button"
          onClick={() => router.push("/today")}
          className={haloButtonClass}
          style={haloButtonStyle}
        >
          Save and close
        </button>
      </div>
    );
  }

  // ── the stop nobody made ───────────────────────────────────────────────
  // A fast is only written to the log when it ends, so this is the one moment the damage can
  // be caught: believe the timer here and the calendar carries a refeed window for weeks.
  if (step === "confirming" && activeFast && runaway) {
    const startedMs = Date.parse(activeFast.startedAt);
    // Derived rather than read from the clock: the hook already ticks elapsedMs, and reading
    // Date.now() during render makes the same render produce different answers.
    const nowMs = startedMs + elapsedMs;
    const parsed = correctedEnd ? new Date(correctedEnd) : null;
    const validCorrection =
      parsed !== null &&
      !Number.isNaN(parsed.getTime()) &&
      parsed.getTime() > startedMs &&
      parsed.getTime() <= nowMs;

    return (
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-5 pb-28 pt-12">
        <h1 className="font-heading text-[25px] leading-snug text-ink">
          This timer has been running for {humanDays(elapsedMs)}
        </h1>
        <p className="font-body text-base leading-relaxed text-ink-muted">
          That is longer than any fast you can plan, so it is more likely a timer that was never
          stopped than a fast you took. If we record it as real, your calendar will treat the
          weeks after it as recovery time and refuse to let you fast.
        </p>

        {error && <p className="font-body text-sm text-alert">{error}</p>}

        {correctedEnd === null ? (
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() =>
                setCorrectedEnd(
                  toLocalInputValue(
                    new Date(Math.min(nowMs, startedMs + (goal ?? 24) * 3_600_000)),
                  ),
                )
              }
              className="flex min-h-[54px] w-full items-center justify-center rounded-full border border-line bg-surface font-accent text-base font-semibold text-ink disabled:opacity-50"
            >
              I stopped earlier — let me say when
            </button>
            <button
              type="button"
              onClick={handleDiscard}
              disabled={saving}
              className="flex min-h-[54px] w-full items-center justify-center rounded-full border border-line bg-surface font-accent text-base font-semibold text-ink disabled:opacity-50"
            >
              {saving ? "Discarding…" : "I forgot to stop it — throw it away"}
            </button>
            <button
              type="button"
              onClick={() => handleEnd()}
              disabled={saving}
              className="flex min-h-[54px] w-full items-center justify-center rounded-full border border-line bg-surface font-accent text-base font-semibold text-ink disabled:opacity-50"
            >
              It is real — I fasted this long
            </button>
            <button
              type="button"
              onClick={() => setStep("running")}
              className={haloButtonClass}
              style={haloButtonStyle}
            >
              I am still fasting
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="font-accent text-xs uppercase tracking-wider text-ink-faint">
                When did you stop?
              </span>
              <input
                type="datetime-local"
                value={correctedEnd}
                min={toLocalInputValue(new Date(startedMs))}
                max={toLocalInputValue(new Date(nowMs))}
                onChange={(e) => setCorrectedEnd(e.target.value)}
                className="min-h-[54px] w-full rounded-2xl border border-line bg-surface-sunk px-4 font-body text-base text-ink"
              />
            </label>
            <p className="font-body text-xs text-ink-muted">
              Started {dateAndTime(activeFast.startedAt)}. Anything between then and now.
            </p>
            {!validCorrection && (
              <p className="font-body text-sm text-alert">
                Pick a moment after the fast started and no later than now.
              </p>
            )}
            <button
              type="button"
              disabled={!validCorrection || saving}
              onClick={() => validCorrection && handleEnd(new Date(correctedEnd))}
              className="flex min-h-[54px] w-full items-center justify-center rounded-full border border-line bg-surface font-accent text-base font-semibold text-ink disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save it as that"}
            </button>
            <button
              type="button"
              onClick={() => setCorrectedEnd(null)}
              className="font-accent text-sm text-ink-muted underline"
            >
              Back
            </button>
          </div>
        )}
      </div>
    );
  }

  // ── the deliberate stop ────────────────────────────────────────────────
  if (step === "confirming" && activeFast) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-5 pb-28 pt-12">
        <h1 className="font-heading text-[25px] leading-snug text-ink">End your fast now?</h1>
        <p className="font-body text-base leading-relaxed text-ink-muted">
          You&apos;re at {human(elapsedMs)}
          {goal && remainingMs > 0 ? `, ${human(remainingMs)} from your goal` : ""}. Ending early
          is always okay. Listen to your body.
        </p>
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => handleEnd()}
            disabled={saving}
            className="flex min-h-[54px] w-full items-center justify-center rounded-full border border-line bg-surface font-accent text-base font-semibold text-ink disabled:opacity-50"
          >
            {saving ? "Ending…" : "Yes, end fast"}
          </button>
          <button
            type="button"
            onClick={() => setStep("running")}
            className={haloButtonClass}
            style={haloButtonStyle}
          >
            Keep going
          </button>
        </div>
      </div>
    );
  }

  // ── running ────────────────────────────────────────────────────────────
  if (!activeFast) return null;
  const circumference = 2 * Math.PI * 80;

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-5 pb-28 pt-7">
      <header className="flex items-center justify-between gap-3">
        <h1 className="font-accent text-xs font-semibold uppercase tracking-[0.2em] text-ink-faint">
          Fasting portal
        </h1>
        <span className="flex min-h-[36px] items-center rounded-full border border-line bg-surface px-3.5 font-accent text-sm font-medium text-ink">
          {fastTypeWord(activeFast.fastType)}
        </span>
      </header>

      <section className="flex flex-col items-center gap-4 rounded-[30px] border border-line bg-surface px-5 py-6">
        <div className="relative h-[184px] w-[184px]">
          <div
            aria-hidden="true"
            className="absolute -inset-6 rounded-full"
            style={{
              background:
                "radial-gradient(circle at 50% 30%, var(--color-halo-core) 0%, color-mix(in srgb, var(--color-halo-glow) 90%, transparent) 26%, color-mix(in srgb, var(--color-halo-mid) 45%, transparent) 46%, color-mix(in srgb, var(--color-halo-rim) 20%, transparent) 60%, transparent 72%)",
            }}
          />
          <svg
            viewBox="0 0 184 184"
            className="relative h-full w-full"
            role="img"
            aria-label={`${human(elapsedMs)} elapsed${goal ? ` of a ${goal} hour goal` : ""}`}
          >
            <defs>
              <linearGradient id="fastRing" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="var(--color-halo-glow)" />
                <stop offset="0.35" stopColor="var(--color-halo-mid)" />
                <stop offset="0.7" stopColor="var(--color-halo-deep)" />
                <stop offset="1" stopColor="var(--color-sea)" />
              </linearGradient>
              <radialGradient id="fastCore" cx="0.5" cy="0.45" r="0.55">
                <stop offset="0" stopColor="var(--color-halo-core)" />
                <stop offset="1" stopColor="var(--color-halo-glow)" />
              </radialGradient>
            </defs>
            <circle cx="92" cy="92" r="80" fill="url(#fastCore)" stroke="var(--color-halo-track)" strokeWidth="10" />
            {progress != null && (
              <circle
                cx="92"
                cy="92"
                r="80"
                fill="none"
                stroke="url(#fastRing)"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={`${circumference * progress} ${circumference}`}
                transform="rotate(-90 92 92)"
              />
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 text-center">
            <span className="font-accent text-xs uppercase tracking-[0.2em] text-ink-faint">
              Elapsed
            </span>
            <span className="font-accent text-[28px] font-bold leading-none tabular-nums text-ink">
              {clock(elapsedMs)}
            </span>
            <span className="font-body text-sm text-ink-muted">
              {goal ? `${Math.round((progress ?? 0) * 100)}% of ${goal}h` : "open-ended"}
            </span>
          </div>
        </div>

        <dl className="grid w-full grid-cols-2 gap-2">
          <div className="rounded-2xl border border-line bg-surface-sunk px-3 py-2.5">
            <dt className="font-accent text-xs uppercase tracking-wider text-ink-faint">Started</dt>
            <dd className="mt-0.5 font-accent text-base font-semibold tabular-nums text-ink">
              {timeOfDay(activeFast.startedAt)}
            </dd>
          </div>
          <div className="rounded-2xl border border-line bg-surface-sunk px-3 py-2.5">
            <dt className="font-accent text-xs uppercase tracking-wider text-ink-faint">
              {goal ? "Goal reached" : "Goal"}
            </dt>
            <dd className="mt-0.5 font-accent text-base font-semibold tabular-nums text-ink">
              {goal
                ? timeOfDay(new Date(Date.parse(activeFast.startedAt) + goal * 3_600_000).toISOString())
                : "Open"}
            </dd>
          </div>
        </dl>
      </section>

      <section className="rounded-[22px] border border-line bg-surface p-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-accent text-xs font-semibold uppercase tracking-[0.2em] text-ink-faint">
            Your body now
          </h2>
          <span className="font-accent text-xs text-ink-faint">approximate</span>
        </div>
        <ul className="mt-3 grid grid-cols-4 gap-2">
          {STAGES_BY_TYPE[activeFast.fastType].map((stage) => {
            const done = hours >= stage.to;
            const now = hours >= stage.from && hours < stage.to;
            return (
              <li key={stage.label} className="flex flex-col gap-1.5">
                <span
                  aria-hidden="true"
                  className="block h-1.5 rounded-full"
                  style={{
                    background: done
                      ? "linear-gradient(90deg,var(--color-halo-glow),var(--color-halo-mid))"
                      : now
                        ? "linear-gradient(90deg,var(--color-halo-mid),var(--color-halo-deep),var(--color-halo-glow))"
                        : "var(--color-halo-track)",
                    boxShadow: now ? "0 0 10px color-mix(in srgb, var(--color-halo-mid) 90%, transparent)" : undefined,
                  }}
                />
                <span
                  className={`font-accent text-xs ${now ? "font-bold text-ink" : "text-ink-muted"}`}
                >
                  {stage.label}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 font-body text-sm leading-relaxed text-ink-muted">
          When a body crosses each stage depends on sleep, your last meal and you. Treat these as
          a guide, not a measurement.
        </p>
      </section>

      {/* The one thing on this screen addressed to the person rather than to their biology.
          Straight from the coach's design, including the second half: somebody who is told
          they may stop is far likelier to be able to carry on. */}
      <section className="rounded-[22px] border border-line bg-surface p-4">
        <h2 className="font-accent text-xs font-semibold uppercase tracking-[0.2em] text-gold">
          Breathe
        </h2>
        <p className="mt-2 font-body text-base leading-relaxed text-ink">
          Four in, six out. You can end early at any time.
        </p>
      </section>

      <button
        type="button"
        onClick={() => setStep("confirming")}
        className="flex min-h-[54px] w-full items-center justify-center rounded-full border border-line bg-surface font-accent text-base font-medium text-ink"
      >
        End fast
      </button>
    </div>
  );
}
