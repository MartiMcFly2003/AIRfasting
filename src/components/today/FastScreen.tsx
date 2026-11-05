"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FastLog } from "@/lib/calendar/fast-plans";
import { insertFastLog } from "@/lib/calendar/persistence/fast-logs";
import { useActiveFast, type ActiveFast } from "@/lib/calendar/use-active-fast";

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
 * These are a clinical claim and not mine to invent — the thresholds come from the coach's own
 * design, and the screen says "approximate" next to them because when a body crosses each one
 * depends on sleep, the last meal and the person.
 */
const STAGES = [
  { label: "Glucose", from: 0, to: 12 },
  { label: "Fat burn", from: 12, to: 16 },
  { label: "Autophagy", from: 16, to: 24 },
  { label: "Renewal", from: 24, to: 36 },
] as const;

const MOODS = ["Light", "Clear", "Tired", "Hungry"] as const;

function fastLabel(type: string): string {
  return type === "dry" ? "Air" : "Water";
}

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

  async function handleEnd() {
    setError(null);
    setSaving(true);
    const stopped = await stop();
    if (!stopped) {
      setSaving(false);
      return;
    }
    const endedAt = new Date();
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
    } catch (caught) {
      // The fast is already stopped; refusing to move on would strand them on a dead timer.
      // Say so, keep the summary, and let them close it.
      setError((caught as Error).message);
    }
    setEnded({ ms: endedAt.getTime() - startedMs, startedAt: stopped.startedAt });
    setSaving(false);
    setStep("summary");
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
          className="flex min-h-[56px] w-full items-center justify-center rounded-full border border-white/95 font-accent text-[17px] font-semibold text-ink"
          style={{
            background:
              "linear-gradient(110deg, #fff6dd 0%, #f9dc98 30%, #f2be66 62%, #fbe3b0 88%, #d9ecf7 100%)",
            boxShadow: "0 12px 28px rgba(226,160,60,0.38), inset 0 1px 0 rgba(255,255,255,0.9)",
          }}
        >
          Save and close
        </button>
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
            onClick={handleEnd}
            disabled={saving}
            className="flex min-h-[54px] w-full items-center justify-center rounded-full border border-line bg-surface font-accent text-base font-semibold text-ink disabled:opacity-50"
          >
            {saving ? "Ending…" : "Yes, end fast"}
          </button>
          <button
            type="button"
            onClick={() => setStep("running")}
            className="flex min-h-[56px] w-full items-center justify-center rounded-full border border-white/95 font-accent text-[17px] font-semibold text-ink"
            style={{
              background:
                "linear-gradient(110deg, #fff6dd 0%, #f9dc98 30%, #f2be66 62%, #fbe3b0 88%, #d9ecf7 100%)",
              boxShadow: "0 12px 28px rgba(226,160,60,0.38), inset 0 1px 0 rgba(255,255,255,0.9)",
            }}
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
          {fastLabel(activeFast.fastType)}
        </span>
      </header>

      <section className="flex flex-col items-center gap-4 rounded-[30px] border border-line bg-surface px-5 py-6">
        <div className="relative h-[184px] w-[184px]">
          <div
            aria-hidden="true"
            className="absolute -inset-6 rounded-full"
            style={{
              background:
                "radial-gradient(circle at 50% 30%, #ffffff 0%, rgba(255,236,190,.9) 26%, rgba(250,200,110,.45) 46%, rgba(170,210,240,.2) 60%, rgba(170,210,240,0) 72%)",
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
                <stop offset="0" stopColor="#fff3d0" />
                <stop offset="0.35" stopColor="#f5cb75" />
                <stop offset="0.7" stopColor="#e8a64c" />
                <stop offset="1" stopColor="#9ccae8" />
              </linearGradient>
              <radialGradient id="fastCore" cx="0.5" cy="0.45" r="0.55">
                <stop offset="0" stopColor="#ffffff" />
                <stop offset="1" stopColor="#fff4de" />
              </radialGradient>
            </defs>
            <circle cx="92" cy="92" r="80" fill="url(#fastCore)" stroke="#f3e7d2" strokeWidth="10" />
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
          {STAGES.map((stage) => {
            const done = hours >= stage.to;
            const now = hours >= stage.from && hours < stage.to;
            return (
              <li key={stage.label} className="flex flex-col gap-1.5">
                <span
                  aria-hidden="true"
                  className="block h-1.5 rounded-full"
                  style={{
                    background: done
                      ? "linear-gradient(90deg,#fff3d0,#f5cb75)"
                      : now
                        ? "linear-gradient(90deg,#f5cb75,#e8a64c,#f7ebd6)"
                        : "#f3e7d2",
                    boxShadow: now ? "0 0 10px rgba(242,190,102,0.9)" : undefined,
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
