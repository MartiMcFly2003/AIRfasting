"use client";

import { useEffect, useRef, useState } from "react";
import { getConsent, setConsent } from "@/lib/analytics/posthog-consent";
import { useHydrated } from "@/lib/use-hydrated";
import { OPEN_COOKIE_PREFERENCES_EVENT } from "./cookie-consent-events";

type Status = "hidden" | "banner" | "preferences";

// DialogPrimitives' buttons are w-full, which put these on a row each and made the banner
// three times taller than its content needs. These size to their label instead, so the whole
// set fits on one line.
const BANNER_BUTTON = "rounded-full px-4 py-1.5 font-accent text-xs transition-colors";

function BannerPrimary(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`${BANNER_BUTTON} bg-action font-medium text-action-ink hover:opacity-90`}
    />
  );
}

function BannerSecondary(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`${BANNER_BUTTON} border border-ivory/20 text-ivory hover:bg-ivory/10`}
    />
  );
}

export function CookieConsentBanner() {
  const hydrated = useHydrated();
  // Set once the visitor acts, overriding whatever the cookie would otherwise imply.
  const [chosen, setChosen] = useState<Status | null>(null);
  const [functional, setFunctional] = useState(false);
  const [analytics, setAnalytics] = useState(false);

  const status: Status = chosen ?? (hydrated && !getConsent() ? "banner" : "hidden");

  function openPreferences() {
    const current = getConsent();
    setFunctional(current?.functional ?? false);
    setAnalytics(current?.analytics ?? false);
    setChosen("preferences");
  }

  useEffect(() => {
    window.addEventListener(OPEN_COOKIE_PREFERENCES_EVENT, openPreferences);
    return () => window.removeEventListener(OPEN_COOKIE_PREFERENCES_EVENT, openPreferences);
  });

  // The banner floats above the page, so hold open a matching gap at the bottom of the
  // document while it's up. Without this it simply sits on top of whatever occupies that
  // strip — on a laptop-height window that was the sign-up form's notifications opt-in and
  // its submit button, both unclickable. Re-measured on resize since the text rewraps.
  const bannerRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = bannerRef.current;
    if (!el) {
      document.body.style.paddingBottom = "";
      return;
    }
    const syncGap = () => {
      document.body.style.paddingBottom = `${el.offsetHeight}px`;
    };
    syncGap();
    const observer = new ResizeObserver(syncGap);
    observer.observe(el);
    return () => {
      observer.disconnect();
      document.body.style.paddingBottom = "";
    };
  }, [status]);

  function acceptAll() {
    setConsent({ functional: true, analytics: true });
    setChosen("hidden");
  }

  function rejectNonEssential() {
    setConsent({ functional: false, analytics: false });
    setChosen("hidden");
  }

  function savePreferences() {
    setConsent({ functional, analytics });
    setChosen("hidden");
  }

  if (status === "hidden") return null;

  return (
    <div ref={bannerRef} className="fixed inset-x-0 bottom-0 z-50 flex justify-center px-4 pb-3">
      <div className="w-full max-w-2xl rounded-2xl border border-line bg-surface p-4 shadow-[0_8px_30px_rgba(120,84,28,0.10)]">
        {status === "banner" && (
          <>
            <p className="font-body text-xs leading-relaxed text-silver">
              We use cookies to run AIRfasting (strictly necessary), remember your preferences
              (functional), and understand how AIRfasting is used so we can improve it
              (analytics). You can accept all, reject non-essential cookies, or manage your
              preferences below.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <BannerPrimary onClick={acceptAll}>Accept All</BannerPrimary>
              <BannerSecondary onClick={rejectNonEssential}>Reject Non-Essential</BannerSecondary>
              <BannerSecondary onClick={openPreferences}>Manage Preferences</BannerSecondary>
            </div>
          </>
        )}

        {status === "preferences" && (
          <>
            <p className="font-heading text-base tracking-wide text-ivory">Cookie Preferences</p>
            <div className="mt-2 flex flex-col gap-2">
              <label className="flex items-start gap-2.5">
                <input type="checkbox" checked disabled className="mt-0.5" />
                <span className="font-body text-xs leading-relaxed text-silver">
                  <span className="text-ivory">Strictly Necessary</span> — required for
                  AIRfasting to function, including login and security.
                </span>
              </label>
              <label className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={functional}
                  onChange={(e) => setFunctional(e.target.checked)}
                  className="mt-0.5"
                />
                <span className="font-body text-xs leading-relaxed text-silver">
                  <span className="text-ivory">Functional</span> — remembers your preferences,
                  like language and planning mode.
                </span>
              </label>
              <label className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={analytics}
                  onChange={(e) => setAnalytics(e.target.checked)}
                  className="mt-0.5"
                />
                <span className="font-body text-xs leading-relaxed text-silver">
                  <span className="text-ivory">Analytics</span> — helps us understand how
                  AIRfasting is used, via PostHog, so we can improve the product.
                </span>
              </label>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <BannerPrimary onClick={savePreferences}>Save Preferences</BannerPrimary>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
