"use client";

import type { ISODate, MoonHighlightType } from "@/lib/calendar";
import type { MoonSuggestionRule } from "@/lib/calendar/moon-suggestions";
import { CancelLink, DialogBody, DialogShell, DialogTitle } from "./DialogPrimitives";

// Editable content, same spirit as the brief's other contextual copy (prep/refeed guidance,
// fasting-duration education) — eventually this would live in Supabase's `content` table so
// it can be updated without a deploy, same as those.
/**
 * What a moon date means on a day your rhythm is not offering for fasting.
 *
 * This dialog used to open on every moon date and said, of all three, that the moon was
 * "information, not a nudge either way" — which is no longer true. A moon date landing on a
 * fast-friendly day is now offered as a fast day, and tapping it plans one; that copy moved to
 * the plan dialog, where the offer is actually made.
 *
 * So what is left here is the other case, and it keeps the promise the old copy was really
 * making: the moon never overrules the body. On a nourish day the moon date is still worth
 * knowing about, and the way to mark it is to eat light and avoid grains — not to fast.
 */
const MOON_HIGHLIGHT_INFO: Record<MoonHighlightType, { title: string; body: string }> = {
  new_moon: {
    title: "New Moon",
    body: "The lunar cycle is beginning again, and traditionally a quiet, supportive day to fast. Your rhythm doesn't ask for fasting today, though, and it comes first — the moon never overrules your body. If you'd like to mark the day, eat light and avoid grains.",
  },
  full_moon: {
    title: "Full Moon",
    body: "The moon is at its fullest — traditionally associated with culmination and release. Your rhythm doesn't ask for fasting today, though, and it comes first — the moon never overrules your body. If you'd like to mark the day, eat light and avoid grains.",
  },
  ekadashi: {
    title: "Ekadashi",
    body: "The 11th day of the lunar fortnight, observed with fasting in several traditions. Your rhythm doesn't ask for fasting today, though, and it comes first — the moon never overrules your body. If you'd like to mark the day, eat light and avoid grains.",
  },
};

/**
 * What a moon date means on a rhythm that puts the fast on the day *after* it.
 *
 * The moon calendar does, so on it a Full Moon is never itself a fast day and the copy above
 * would tell somebody their rhythm is not asking for a fast when in truth it is asking for one
 * tomorrow. “Tomorrow” is safe to promise here rather than hedged: day 1 of that calendar is the
 * New Moon and its halves turn on the Full Moon, so the day after each moon lands inside a
 * fast-friendly band by construction (days 1–10 and the first days of the waning half).
 */
const MOON_HIGHLIGHT_DAY_BEFORE_INFO: Partial<Record<MoonHighlightType, { title: string; body: string }>> = {
  new_moon: {
    title: "New Moon",
    body: "The lunar cycle is beginning again. On this rhythm your fast comes tomorrow, the day after the New Moon, as your energy comes back up with it. Today, eat light and avoid grains.",
  },
  full_moon: {
    title: "Full Moon",
    body: "The moon is at its fullest — traditionally associated with culmination and release. On this rhythm your fast comes tomorrow, the day after the Full Moon, once it has begun to wane. Today, eat light and avoid grains.",
  },
};

/**
 * What a moon date means on a rhythm that does not offer it as a fast day at all.
 *
 * One case: Ekadashi on the moon calendar before the coach’s three months have passed. It is a
 * light-eating day then, and saying so is the whole point — the generic copy above would blame
 * the band for it and leave somebody on a fast-friendly day wondering why the day is not offered.
 */
const MOON_HIGHLIGHT_NOT_FASTED_INFO: Partial<Record<MoonHighlightType, { title: string; body: string }>> = {
  ekadashi: {
    title: "Ekadashi",
    body: "The 11th day of the lunar fortnight, observed with fasting in several traditions. On this rhythm it is a light-eating day rather than a fast day while your body settles — eat light and avoid grains. After about three months, once this rhythm feels safe in your body, you can choose to fast on Ekadashi too.",
  },
};

// One-off override for the rare solar eclipse coinciding with this particular new moon — every
// other new moon keeps the evergreen copy above.
const DATE_OVERRIDES: Partial<Record<ISODate, { title: string; body: string }>> = {
  "2026-08-12": {
    title: "New Moon — with a Rare Solar Eclipse",
    body: "Today's new moon lines up with a total solar eclipse, the sun and moon so closely aligned that the sky itself dims for a few minutes. It's a rare thing to witness. Your rhythm doesn't ask for fasting today, though, and it comes first — but it's fitting to keep things light on a day when the sun does too. Eat light and avoid grains.",
  },
};

export interface MoonHighlightDialogProps {
  date: ISODate;
  type: MoonHighlightType;
  /** This rhythm’s own rule for the moon, so the copy can say what the rhythm actually does with
   *  the date rather than restate it and risk disagreeing. Omitted where the rule is the default
   *  one, which offers every moon date on the day it falls. */
  moonSuggestionRule?: MoonSuggestionRule;
  onClose: () => void;
}

export function MoonHighlightDialog({ date, type, moonSuggestionRule, onClose }: MoonHighlightDialogProps) {
  // Three things a rhythm can do with a moon date, and the copy follows the rule rather than the
  // calendar it came from: offer it on the day (nothing to explain beyond the band), offer it a
  // day late, or not offer it at all.
  const offset = moonSuggestionRule ? moonSuggestionRule[type] : 0;
  const byRule =
    offset === 1 ? MOON_HIGHLIGHT_DAY_BEFORE_INFO[type] : offset === undefined ? MOON_HIGHLIGHT_NOT_FASTED_INFO[type] : undefined;
  const { title, body } = DATE_OVERRIDES[date] ?? byRule ?? MOON_HIGHLIGHT_INFO[type];
  const dateLabel = new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });

  return (
    <DialogShell>
      <p className="font-accent text-xs uppercase tracking-wider text-gold">{dateLabel}</p>
      <div className="mt-1">
        <DialogTitle>{title}</DialogTitle>
      </div>
      <DialogBody>{body}</DialogBody>
      <CancelLink onClick={onClose}>Close</CancelLink>
    </DialogShell>
  );
}
