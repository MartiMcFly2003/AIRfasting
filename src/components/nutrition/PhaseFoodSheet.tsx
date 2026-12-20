"use client";

import { useState } from "react";
import { DialogShell, DialogTitle } from "@/components/calendar/DialogPrimitives";
import { PHASE_LABELS } from "@/components/calendar/MonthCalendar";
import type { PhaseBlockName } from "@/lib/calendar";
import {
  GLOSSARY,
  PHASE_FOOD,
  parseTipLine,
  type GlossaryTerm,
} from "@/lib/nutrition/phase-food";

/**
 * A line of the tip, with its glossary words tappable.
 *
 * The note opens underneath the line it belongs to rather than in a sheet of its own. A second
 * sheet over the first is a trap on a phone — two things to dismiss, and the back gesture
 * closes the wrong one — and the meaning of a word is a sentence, not a destination.
 */
function TipLine({
  line,
  openTerm,
  onToggle,
}: {
  line: string;
  openTerm: GlossaryTerm | null;
  onToggle: (term: GlossaryTerm) => void;
}) {
  const segments = parseTipLine(line);
  const termHere = segments.find((s) => s.term && s.term === openTerm)?.term;

  return (
    <>
      <span>
        {segments.map((segment, i) =>
          segment.term ? (
            <button
              key={i}
              type="button"
              onClick={() => onToggle(segment.term!)}
              aria-expanded={openTerm === segment.term}
              className="font-medium text-gold underline decoration-gold/40 underline-offset-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            >
              {segment.text}
            </button>
          ) : (
            <span key={i}>{segment.text}</span>
          ),
        )}
      </span>
      {termHere && (
        <span className="mt-2 block rounded-xl bg-ground px-3.5 py-3">
          <span className="block font-accent text-[11px] uppercase tracking-[0.14em] text-ink-faint">
            {GLOSSARY[termHere].title}
          </span>
          {GLOSSARY[termHere].lines.map((text) => (
            <span key={text} className="mt-1.5 block font-body text-[13px] leading-relaxed text-ink-muted">
              {text}
            </span>
          ))}
        </span>
      )}
    </>
  );
}

/**
 * The whole tip for a phase, opened from the one-line panel.
 *
 * Deliberately text and nothing else: no illustration, no new shape. The rhythm screen's colour
 * strip already carries where somebody is, and a picture here would be decoration competing
 * with the only thing on the sheet worth reading.
 *
 * The phase is named but its day range is not. The four phases are scaled to each person's
 * cycle length, so "Days 1-10" is true of a 28-day cycle and a lie on a 32-day one.
 */
export function PhaseFoodSheet({
  block,
  onClose,
}: {
  block: PhaseBlockName;
  onClose: () => void;
}) {
  const [openTerm, setOpenTerm] = useState<GlossaryTerm | null>(null);
  const food = PHASE_FOOD[block];
  const toggle = (term: GlossaryTerm) => setOpenTerm((current) => (current === term ? null : term));

  return (
    <DialogShell>
      <DialogTitle>{PHASE_LABELS[block]}</DialogTitle>

      <div className="mt-3 flex flex-col gap-3">
        {food.more.intro.map((line) => (
          <p key={line} className="font-body text-sm leading-relaxed text-ink-muted">
            <TipLine line={line} openTerm={openTerm} onToggle={toggle} />
          </p>
        ))}
      </div>

      <ul className="mt-4 flex flex-col gap-3">
        {food.more.bullets.map((line) => (
          <li key={line} className="flex gap-2.5 font-body text-sm leading-relaxed text-ink">
            <span aria-hidden="true" className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-gold" />
            <span className="min-w-0">
              <TipLine line={line} openTerm={openTerm} onToggle={toggle} />
            </span>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={onClose}
        className="mt-6 min-h-[44px] w-full rounded-full border border-line font-accent text-sm text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-gold"
      >
        Close
      </button>
    </DialogShell>
  );
}
