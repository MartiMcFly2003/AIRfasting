"use client";

import { useSyncExternalStore } from "react";
import type { ISODate } from "@/lib/calendar";
import {
  OBSERVANCES,
  OBSERVANCE_YEAR,
  TRADITIONS,
  type Observance,
  type Tradition,
} from "@/lib/sacred/observances";

const STORE_KEY = "air.sacred.traditions";

/**
 * The chosen traditions, read straight from localStorage rather than copied into state.
 *
 * The obvious version — default in useState, real value in an effect — renders the wrong
 * list for one frame and sets state from inside an effect to correct it. useSyncExternalStore
 * is what React provides for exactly this: the server and the first client render both get
 * ALL_ON, and the stored choice is read in the same pass rather than a frame later.
 *
 * getSnapshot has to return the SAME Set when nothing has changed or React re-renders for
 * ever, so the parse is cached against the raw string it came from.
 */
const ALL_ON: ReadonlySet<Tradition> = new Set(TRADITIONS);

let cache: { raw: string | null; value: ReadonlySet<Tradition> } = { raw: null, value: ALL_ON };
const listeners = new Set<() => void>();

function readStored(): string | null {
  // A browser with storage blocked throws on access; it then keeps the default rather
  // than losing the screen.
  try {
    return window.localStorage.getItem(STORE_KEY);
  } catch {
    return null;
  }
}

function getSnapshot(): ReadonlySet<Tradition> {
  const raw = readStored();
  if (raw === cache.raw) return cache.value;
  let value: ReadonlySet<Tradition> = ALL_ON;
  if (raw) {
    try {
      const names: unknown = JSON.parse(raw);
      // Intersected with the real list, so a tradition renamed or dropped later cannot
      // resurrect itself out of somebody’s browser.
      if (Array.isArray(names)) value = new Set(TRADITIONS.filter((t) => names.includes(t)));
    } catch {
      // Unreadable stored value: fall back to showing everything.
    }
  }
  cache = { raw, value };
  return value;
}

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  // Another tab changing the choice should move this one too.
  window.addEventListener("storage", notify);
  return () => {
    listeners.delete(notify);
    window.removeEventListener("storage", notify);
  };
}

function setTraditions(next: ReadonlySet<Tradition>) {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify([...next]));
  } catch {
    // The choice cannot be remembered; show it anyway for this visit.
    cache = { raw: cache.raw, value: next };
  }
  for (const notify of listeners) notify();
}

/** "8" and "FEB" — the two halves of the date column. Built from the ISO date rather than
 *  stored twice, so a corrected date cannot disagree with the month printed beside it. */
function dateParts(date: ISODate): { month: string; day: string } {
  const d = new Date(`${date}T00:00:00`);
  return {
    month: d.toLocaleDateString("en-GB", { month: "short" }).toUpperCase(),
    day: String(d.getDate()),
  };
}

/**
 * The sacred fasting days of the traditions a person follows.
 *
 * Reading only. Nothing here plans a fast or promises a reminder — Divya's design has a Plan
 * button on every row and reminders a week, two days and a day before, and those are a later
 * piece of work. A button that looked like it planned something and did not would be worse
 * than no button, so there is none yet.
 *
 * The moon is not in this list. It used to be the whole of this screen, but Divya's design
 * says plainly that Ekadashi and the moons belong in the calendar, which is where they are —
 * as the dots on the grid. The line under the year heading says so, because somebody who came
 * here looking for them needs to be told where they went.
 */
export function SacredPanel({ today }: { today: ISODate | null }) {
  const on = useSyncExternalStore(subscribe, getSnapshot, () => ALL_ON);

  function toggle(tradition: Tradition) {
    const next = new Set(on);
    if (next.has(tradition)) next.delete(tradition);
    else next.add(tradition);
    setTraditions(next);
  }
  const shown = OBSERVANCES.filter((o) => on.has(o.tradition));
  const dated = shown.filter((o) => o.date);
  const recurring = shown.filter((o) => !o.date);

  return (
    <div className="w-full max-w-xl pt-6">
      <p className="font-body text-[15px] leading-relaxed text-ink-muted">
        The world&rsquo;s most powerful fasting days. Turn off the traditions you don&rsquo;t
        follow &mdash; what is left is yours to read.
      </p>

      <h3 className="mt-7 font-accent text-[11px] uppercase tracking-[0.18em] text-ink-faint">
        My traditions
      </h3>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {TRADITIONS.map((tradition) => {
          const isOn = on.has(tradition);
          return (
            <button
              key={tradition}
              type="button"
              onClick={() => toggle(tradition)}
              aria-pressed={isOn}
              className={`h-9 rounded-full px-3.5 font-body text-sm transition-colors ${
                isOn
                  ? "bg-ink text-ground"
                  : "border border-ink/20 bg-surface/60 text-ink hover:border-ink/40"
              }`}
            >
              {tradition}
            </button>
          );
        })}
      </div>

      <div className="mt-6 flex items-baseline justify-between gap-4 border-b border-line pb-2">
        <span className="font-accent text-[11px] uppercase tracking-[0.18em] text-ink-faint">
          {OBSERVANCE_YEAR}
        </span>
        <span className="font-body text-[13px] text-ink-muted">
          Ekadashi and moons are in your calendar
        </span>
      </div>

      {shown.length === 0 ? (
        <p className="mt-6 font-body text-[15px] text-ink-muted">
          No traditions chosen. Turn one back on above to see its days.
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {[...dated, ...recurring].map((observance) => (
            <ObservanceRow key={observance.id} observance={observance} today={today} />
          ))}
        </ul>
      )}

      {/* The one line the per-day dialogs each used to carry. It is the whole posture of the
          app towards every calendar on this screen, so it is said once, plainly, at the end. */}
      <p className="mt-8 border-t border-line pt-4 font-body text-sm leading-relaxed text-ink-muted">
        The moon never overrules your body. If a sacred day falls when your rhythm is not asking
        you to fast, you can mark it by eating light and avoiding grains instead.
      </p>
    </div>
  );
}

function ObservanceRow({ observance, today }: { observance: Observance; today: ISODate | null }) {
  // Past dates are not dimmed, though the first version did. ink-muted on the page is 5.04:1,
  // barely over the floor, so fading a row at all puts its description under it — at 45% the
  // detail line measured 1.86:1. A year list is a reference rather than a to-do, so a day gone
  // by is not stale, and the dimming was buying a signal nobody needs at the price of text
  // some people could not read.
  const isToday = today != null && observance.date === today;
  const parts = observance.date ? dateParts(observance.date) : null;

  return (
    <li className="flex items-center gap-3.5 py-3.5">
      <span className="flex w-[46px] shrink-0 flex-col items-center">
        {parts ? (
          <>
            <span className="font-accent text-[10px] uppercase tracking-[0.14em] text-ink-faint">
              {parts.month}
            </span>
            <span className={`font-serif text-[26px] leading-none ${isToday ? "text-gold" : "text-ink"}`}>
              {parts.day}
            </span>
          </>
        ) : (
          /* The recurring patterns have no date to show, so the cadence stands in the same
             column — "Mon Thu", "Moon". Smaller and in two words where it needs them, which is
             why it is the accent face rather than the serif the numerals use. */
          <span className="text-center font-accent text-[11px] font-medium leading-[1.3] text-ink">
            {observance.cadence}
          </span>
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-body text-[16px] font-medium text-ink">{observance.name}</span>
        <span className="font-body text-[13px] leading-snug text-ink-muted">
          {observance.detail}
        </span>
      </span>
      {isToday && (
        <span className="shrink-0 font-accent text-[13px] text-gold">Today</span>
      )}
    </li>
  );
}
