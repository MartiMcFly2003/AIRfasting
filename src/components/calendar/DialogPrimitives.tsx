"use client";

/**
 * Every dialog in the app renders through this.
 *
 * On a phone it is a bottom sheet: it rises from the bottom edge, covers only as much as its
 * content needs, and leaves the screen above it visible. A centred box put the controls under
 * the thumb and the context behind the hand — on the calendar it covered the very day you had
 * just tapped. On a tablet or desktop, where neither problem exists, it stays a centred card.
 *
 * The scrim is a warm brown rather than the theme's own background. It used to be
 * `bg-obsidian/80`, which was correct on the dark theme and became cream-on-cream when the app
 * went light: a scrim that dimmed nothing.
 */
export function DialogShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(74,53,22,0.42)] backdrop-blur-[3px] sm:items-center sm:px-6">
      <div
        className="
          max-h-[88svh] w-full overflow-y-auto overscroll-contain
          rounded-t-[28px] border border-ink/10 bg-surface
          px-6 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]
          shadow-[0_-16px_50px_rgba(120,84,28,0.22)]
          motion-safe:animate-[sheet-rise_0.28s_cubic-bezier(0.2,0.8,0.2,1)]
          sm:max-w-sm sm:rounded-2xl sm:p-6
          sm:shadow-[0_18px_48px_rgba(120,84,28,0.18)] sm:motion-safe:animate-none
        "
      >
        {/* Grab handle — the affordance that says "this came up from the bottom and goes back
            down". Hidden once the sheet becomes a centred card, where it would be a lie. */}
        <div
          aria-hidden="true"
          className="mx-auto mb-4 h-[5px] w-11 rounded-full bg-ink/15 sm:hidden"
        />
        {children}
      </div>
    </div>
  );
}

export function DialogTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="font-heading text-2xl tracking-wide text-ivory">{children}</h2>;
}

export function DialogBody({ children }: { children: React.ReactNode }) {
  return <p className="mt-3 font-body text-sm leading-relaxed text-silver">{children}</p>;
}

export function PrimaryButton(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className="w-full rounded-full bg-coral px-4 py-2.5 font-accent text-sm font-medium text-obsidian transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
    />
  );
}

export function SecondaryButton(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className="w-full rounded-full border border-ivory/20 px-4 py-2.5 font-accent text-sm text-ivory transition-colors hover:bg-ivory/10"
    />
  );
}

export function CancelLink(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className="mt-4 w-full text-center font-accent text-xs text-silver hover:text-ivory hover:underline"
    />
  );
}
