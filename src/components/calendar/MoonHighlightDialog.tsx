"use client";

import type { ISODate, MoonHighlightType } from "@/lib/calendar";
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
  onClose: () => void;
}

export function MoonHighlightDialog({ date, type, onClose }: MoonHighlightDialogProps) {
  const { title, body } = DATE_OVERRIDES[date] ?? MOON_HIGHLIGHT_INFO[type];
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
