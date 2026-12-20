"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * The app's five destinations, fixed to the bottom of every screen.
 *
 * Two of them lead nowhere yet. Coach and Circle are in the bar because the shape of the app is
 * five tabs and building it for three means rebuilding it twice — but a tab that silently does
 * nothing is worse than one that says so, hence `ready`.
 */
const TABS = [
  { href: "/today", label: "Today", ready: true },
  { href: "/calendar", label: "Rhythm", ready: true },
  { href: "/coach", label: "Coach", ready: false },
  { href: "/circle", label: "Circle", ready: false },
  { href: "/settings", label: "Me", ready: true },
] as const;

function Icon({ name, active }: { name: string; active: boolean }) {
  const stroke = 1.9;
  const common = {
    width: 23,
    height: 23,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: active ? stroke + 0.3 : stroke,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (name === "Today")
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="4.3" />
        <path d="M12 2.8v2.1M12 19.1v2.1M2.8 12h2.1M19.1 12h2.1M5.5 5.5l1.5 1.5M17 17l1.5 1.5M18.5 5.5 17 7M7 17l-1.5 1.5" />
      </svg>
    );
  if (name === "Rhythm")
    return (
      // A crescent, not a calendar grid. The tab leads to a cycle, and a grid of squares is
      // the thing this redesign is getting away from.
      <svg {...common}>
        <path d="M19 14.8A8 8 0 1 1 9.2 5a6.3 6.3 0 0 0 9.8 9.8Z" />
      </svg>
    );
  if (name === "Coach")
    return (
      <svg {...common}>
        <path d="M20.3 12.6a7.5 7.5 0 0 1-8.1 7.5L5.1 21.3l1.3-4.7a7.5 7.5 0 1 1 13.9-4z" />
      </svg>
    );
  if (name === "Circle")
    return (
      <svg {...common}>
        <circle cx="9" cy="9.4" r="3.3" />
        <path d="M2.9 20.1a6.3 6.3 0 0 1 12.2 0M16.3 7.3a3.1 3.1 0 0 1 0 5.9M18.3 20.1a5.5 5.5 0 0 0-2.3-4.2" />
      </svg>
    );
  return (
    <svg {...common}>
      <circle cx="12" cy="8.4" r="3.7" />
      <path d="M4.7 20.3a7.3 7.3 0 0 1 14.6 0" />
    </svg>
  );
}

export function TabBar() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur-sm"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <ul className="mx-auto grid max-w-xl grid-cols-5">
        {TABS.map((tab) => {
          const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          const body = (
            <>
              <Icon name={tab.label} active={active} />
              <span className="font-accent text-[11px] font-medium tracking-wide">{tab.label}</span>
            </>
          );
          // 44px is the floor for a tap target; these clear it with the label included.
          const shared =
            "flex min-h-[54px] w-full flex-col items-center justify-center gap-1 px-1 py-1.5";

          return (
            <li key={tab.href}>
              {tab.ready ? (
                <Link
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={`${shared} ${active ? "text-ink" : "text-ink-faint hover:text-ink-muted"}`}
                >
                  {body}
                </Link>
              ) : (
                <span
                  aria-disabled="true"
                  title={`${tab.label} is not ready yet`}
                  className={`${shared} cursor-default text-ink-faint/45`}
                >
                  {body}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
