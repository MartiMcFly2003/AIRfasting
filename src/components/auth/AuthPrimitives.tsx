"use client";

/**
 * Same card styling as onboarding/OnboardingPrimitives.tsx's OnboardingShell — a small
 * intentional duplication rather than a cross-domain import, matching how OnboardingShell
 * itself duplicated DialogShell's classes instead of importing it.
 */
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6 shadow-[0_8px_30px_rgba(120,84,28,0.10)]">
      {children}
    </div>
  );
}

export function InlineError({ children }: { children: React.ReactNode }) {
  return <p className="mt-2 font-accent text-xs text-coral">{children}</p>;
}

export const FIELD_LABEL = "font-accent text-xs uppercase tracking-wider text-silver";
export const TEXT_INPUT =
  "mt-1 w-full rounded-lg border border-ivory/20 bg-transparent px-3 py-2 font-body text-sm text-ivory focus:outline-none [color-scheme:light]";
