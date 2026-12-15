"use client";

import Link from "next/link";

type TabId = "today" | "rhythm" | "coach" | "circle" | "me";

interface Tab {
  id: TabId;
  label: string;
  href: string | null;
  Icon: (props: React.SVGProps<SVGSVGElement>) => React.JSX.Element;
}

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const TodayIcon = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" {...p}>
    <circle cx="12" cy="12" r="8" {...stroke} />
  </svg>
);

const RhythmIcon = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" {...p}>
    <path d="M19 14.8A8 8 0 1 1 9.2 5a6.3 6.3 0 0 0 9.8 9.8Z" {...stroke} />
  </svg>
);

const CoachIcon = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" {...p}>
    <path d="M20 14a2 2 0 0 1-2 2H9l-4 3v-3H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2Z" {...stroke} />
  </svg>
);

const CircleIcon = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" {...p}>
    <circle cx="9" cy="12" r="5.5" {...stroke} />
    <circle cx="15" cy="12" r="5.5" {...stroke} />
  </svg>
);

const MeIcon = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" {...p}>
    <circle cx="12" cy="8.5" r="3.5" {...stroke} />
    <path d="M5.5 19a6.5 6.5 0 0 1 13 0" {...stroke} />
  </svg>
);

/**
 * Five tabs, three of which go anywhere.
 *
 * Coach and Circle are in the bar for January but lead nowhere, and that is a deliberate choice
 * rather than an oversight: the shape of the app is part of what someone is buying into, and
 * hiding two thirds of it until later makes the thing look smaller than it is. They are rendered
 * as disabled buttons rather than dead links, so a screen reader announces them as not yet
 * available instead of promising a destination that isn't there.
 */
const TABS: Tab[] = [
  { id: "today", label: "Today", href: "/today", Icon: TodayIcon },
  { id: "rhythm", label: "Rhythm", href: "/calendar", Icon: RhythmIcon },
  { id: "coach", label: "Coach", href: null, Icon: CoachIcon },
  { id: "circle", label: "Circle", href: null, Icon: CircleIcon },
  { id: "me", label: "Me", href: "/settings", Icon: MeIcon },
];

export function AppTabBar({ active }: { active: TabId }) {
  return (
    <nav
      aria-label="Main"
      className="sticky bottom-0 border-t border-line bg-surface/95 backdrop-blur-sm"
    >
      <ul className="flex">
        {TABS.map(({ id, label, href, Icon }) => {
          const isActive = id === active;
          const body = (
            <>
              <Icon
                className={`h-[22px] w-[22px] ${isActive ? "text-ink" : "text-ink-faint"}`}
                aria-hidden="true"
              />
              <span
                className={`font-accent text-[11px] ${
                  isActive ? "font-medium text-ink" : "text-ink-faint"
                }`}
              >
                {label}
              </span>
            </>
          );

          return (
            <li key={id} className="flex-1">
              {href ? (
                <Link
                  href={href}
                  aria-current={isActive ? "page" : undefined}
                  className="flex min-h-[56px] flex-col items-center justify-center gap-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                >
                  {body}
                </Link>
              ) : (
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  title={`${label} is coming later`}
                  className="flex min-h-[56px] w-full cursor-default flex-col items-center justify-center gap-1 opacity-45"
                >
                  {body}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
