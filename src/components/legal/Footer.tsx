"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { OPEN_COOKIE_PREFERENCES_EVENT } from "./cookie-consent-events";

const LINK_CLASS = "hover:text-ivory hover:underline";

/** Screens that carry the bottom tab bar. The legal links live under Me on those, because a
 *  second row of links below a fixed nav is both ugly and easy to miss — and the nav is the
 *  thing a thumb is reaching for there. Everywhere else, including Me itself, keeps the
 *  footer, so the links are never more than one tap away. */
// The dev harnesses render the same shell, and are here so a screen can be judged before it
// is wired up. A footer they would not have in the real app makes that judgement wrong.
const SHELL_ROUTES = ["/calendar", "/today", "/fast", "/dev-rhythm", "/dev-calendar"];

export function Footer() {
  const pathname = usePathname();
  if (SHELL_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`))) {
    return null;
  }

  return (
    <footer className="mt-auto flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-ivory/10 px-6 py-6 font-accent text-xs text-silver">
      <Link href="/terms" className={LINK_CLASS}>
        Terms
      </Link>
      <Link href="/privacy" className={LINK_CLASS}>
        Privacy
      </Link>
      <Link href="/cookie-policy" className={LINK_CLASS}>
        Cookie Policy
      </Link>
      <Link href="/health-disclaimer" className={LINK_CLASS}>
        Health Disclaimer
      </Link>
      <button
        type="button"
        onClick={() => window.dispatchEvent(new CustomEvent(OPEN_COOKIE_PREFERENCES_EVENT))}
        className={LINK_CLASS}
      >
        Cookie Settings
      </button>
    </footer>
  );
}
