"use client";

import { useCallback, useEffect, useState } from "react";
import type { FastType } from "./fast-plans";
import { clearActiveFast, saveActiveFast } from "./persistence/active-fast";

/**
 * The fast running right now.
 *
 * It lives on the server, in four columns on the person's profile. It used to live in
 * localStorage, which survived a refresh and nothing else: a fast begun on a phone was
 * invisible on a laptop, and a replaced phone lost it mid-way. A fast can run three days.
 *
 * The screen is seeded with what the server already knew — the page that renders this has read
 * it — so there is no loading state and no flash of "no fast running" in front of somebody who
 * is, in fact, fasting.
 */
export interface ActiveFast {
  /** ISO 8601 timestamp, includes time (unlike ISODate used elsewhere). */
  startedAt: string;
  fastType: FastType;
  /** Set when this live fast is tracking against an existing plan; null for an ad-hoc fast. */
  planId: string | null;
  /** What they are fasting toward. Null for an open-ended fast, which is a choice. */
  goalHours?: number | null;
}

export interface UseActiveFastResult {
  activeFast: ActiveFast | null;
  /** Writes through to the server; the screen updates immediately either way. */
  start: (fastType: FastType, planId: string | null, goalHours: number | null) => Promise<void>;
  /** Clears it and returns what was running, so the caller can build a FastLog. */
  stop: () => Promise<ActiveFast | null>;
  elapsedMs: number;
  /** Set when a write failed — the screen has already moved, so somebody has to say so. */
  syncError: string | null;
}

export function useActiveFast(
  userId: string,
  initialActiveFast: ActiveFast | null,
  /**
   * The clock the server rendered with.
   *
   * Without it the server computes elapsed time a fraction of a second before the browser
   * does, the ring's dash offset differs in the sixth decimal place, and React reports a
   * hydration mismatch on every page that shows a running fast. Starting from the server's
   * own reading makes the first client render identical by construction; the interval below
   * takes over a second later and nobody sees the difference.
   */
  serverNow: number,
): UseActiveFastResult {
  const [activeFast, setActiveFast] = useState<ActiveFast | null>(initialActiveFast);
  const [now, setNow] = useState(serverNow);
  const [syncError, setSyncError] = useState<string | null>(null);

  useEffect(() => {
    if (!activeFast) return;
    // Every second rather than every minute: a number that only moves once a minute reads as
    // frozen, and the whole point of this screen is that something is running.
    const id = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(id);
  }, [activeFast]);

  const start = useCallback(
    async (fastType: FastType, planId: string | null, goalHours: number | null) => {
      const next: ActiveFast = {
        startedAt: new Date().toISOString(),
        fastType,
        planId,
        goalHours,
      };
      // Shown first, saved second. A fast that starts the moment it is tapped and reconciles
      // afterwards is right far more often than a spinner over a button.
      setActiveFast(next);
      setNow(Date.now());
      setSyncError(null);
      try {
        await saveActiveFast(userId, next);
      } catch (error) {
        setSyncError((error as Error).message);
      }
    },
    [userId],
  );

  const stop = useCallback(async () => {
    const current = activeFast;
    setActiveFast(null);
    setSyncError(null);
    try {
      await clearActiveFast(userId);
    } catch (error) {
      setSyncError((error as Error).message);
    }
    return current;
  }, [activeFast, userId]);

  const elapsedMs = activeFast ? now - new Date(activeFast.startedAt).getTime() : 0;
  return { activeFast, start, stop, elapsedMs, syncError };
}
