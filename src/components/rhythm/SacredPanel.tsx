import { EkadashiSparkleIcon, FullMoonIcon, NewMoonIcon } from "@/components/calendar/MoonIcons";
import type { ISODate, MoonHighlightType } from "@/lib/calendar";

/**
 * What each kind of sacred day is.
 *
 * Deliberately not the copy in MoonHighlightDialog, which says "your rhythm doesn't ask for
 * fasting today" — true of the one day that dialog opens on, and false of a date three weeks
 * out. Here the same days are being read about rather than acted on, so what is left is the
 * description, and the principle it was really carrying moves to a single closing line rather
 * than being repeated under all four dates.
 */
const MEANINGS: Record<MoonHighlightType, { title: string; body: string }> = {
  new_moon: {
    title: "New Moon",
    body: "The lunar cycle beginning again. Traditionally a quiet, supportive day to fast.",
  },
  full_moon: {
    title: "Full Moon",
    body: "The moon at its fullest, traditionally associated with culmination and release.",
  },
  ekadashi: {
    title: "Ekadashi",
    body: "The 11th day of the lunar fortnight, observed with fasting in several traditions. It falls twice a lunar month, and is counted from sunrise where you are.",
  },
};

const GLYPHS: Record<MoonHighlightType, (props: { className?: string }) => React.JSX.Element> = {
  new_moon: NewMoonIcon,
  full_moon: FullMoonIcon,
  ekadashi: EkadashiSparkleIcon,
};

/** "Tue 8 Dec" — short, because the month is already the heading above the list. */
function formatShortDay(date: ISODate): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

/**
 * The month's lunar dates, and what they are.
 *
 * This is the reading view. Nothing here plans a fast — the dates that your rhythm can actually
 * offer are on My rhythm, where the app can weigh them against the cycle. Keeping the two apart
 * is what lets this screen describe a tradition without appearing to prescribe from it.
 *
 * The full glyphs are used here, not the grid's 6px dots. On a calendar they were the loudest
 * thing on a day whose subject was fasting; here the lunar month is the subject, so a sparkle
 * is the point rather than a distraction.
 */
export function SacredPanel({
  moonHighlights,
  today,
  month,
  monthLabel,
}: {
  moonHighlights: Partial<Record<ISODate, MoonHighlightType>>;
  /** Marks one row as today and dims the ones gone by. Null before the browser has resolved
   *  the time zone, when nothing is marked rather than the server's idea of today standing in
   *  for hers. */
  today: ISODate | null;
  /** The month being read, as YYYY-MM. Follows the calendar's month navigation rather than
   *  today, so paging forward shows that month's dates and not this one's. */
  month: string;
  monthLabel: string;
}) {
  const dates = Object.keys(moonHighlights)
    .filter((date) => date.startsWith(month))
    .sort() as ISODate[];

  // Which kinds actually fall this month, in the order they first appear, so the explanations
  // below match the list above instead of listing a kind nobody can see a date for.
  const kinds: MoonHighlightType[] = [];
  for (const date of dates) {
    const kind = moonHighlights[date];
    if (kind && !kinds.includes(kind)) kinds.push(kind);
  }

  return (
    <div className="w-full max-w-xl pt-6">
      <p className="font-body text-[15px] leading-relaxed text-ink-muted">
        The month&rsquo;s lunar dates, and what they are. Your own fasting days stay on My
        rhythm &mdash; this is for reading.
      </p>

      {dates.length === 0 ? (
        <p className="mt-6 font-body text-[15px] text-ink-muted">
          No lunar dates fall in {monthLabel}.
        </p>
      ) : (
        <>
          <h3 className="mt-7 font-accent text-[11px] uppercase tracking-[0.18em] text-ink-faint">
            {monthLabel}
          </h3>
          <ul className="mt-2 divide-y divide-line rounded-2xl bg-surface px-5">
            {dates.map((date) => {
              const kind = moonHighlights[date];
              if (!kind) return null;
              const Glyph = GLYPHS[kind];
              const isToday = today != null && date === today;
              const isPast = today != null && date < today;
              return (
                <li key={date} className="flex items-center gap-3.5 py-3.5">
                  <Glyph
                    className={`h-6 w-6 shrink-0 text-gold ${isPast ? "opacity-40" : ""}`}
                  />
                  <span className={`flex-1 font-body text-[15px] ${isPast ? "text-ink-faint" : "text-ink"}`}>
                    {MEANINGS[kind].title}
                  </span>
                  <span
                    className={`font-accent text-[13px] ${isToday ? "text-gold" : "text-ink-faint"}`}
                  >
                    {isToday ? "Today" : formatShortDay(date)}
                  </span>
                </li>
              );
            })}
          </ul>

          <h3 className="mt-8 font-accent text-[11px] uppercase tracking-[0.18em] text-ink-faint">
            What these days mean
          </h3>
          <dl className="mt-2 flex flex-col gap-4">
            {kinds.map((kind) => (
              <div key={kind}>
                <dt className="font-body text-[15px] text-ink">{MEANINGS[kind].title}</dt>
                <dd className="mt-1 font-body text-sm leading-relaxed text-ink-muted">
                  {MEANINGS[kind].body}
                </dd>
              </div>
            ))}
          </dl>
        </>
      )}

      {/* The one line the per-day dialogs each used to carry. It is the whole posture of the
          app towards the lunar calendar, so it is said once, plainly, at the end. */}
      <p className="mt-8 border-t border-line pt-4 font-body text-sm leading-relaxed text-ink-muted">
        The moon never overrules your body. If a sacred day falls when your rhythm is not asking
        you to fast, you can mark it by eating light and avoiding grains instead.
      </p>
    </div>
  );
}
