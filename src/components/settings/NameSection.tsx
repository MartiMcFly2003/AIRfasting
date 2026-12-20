"use client";

import { useState } from "react";
import { PrimaryButton } from "@/components/calendar/DialogPrimitives";
import { createClient } from "@/lib/supabase/client";

/** Matches AuthPrimitives.tsx / OnboardingPrimitives.tsx's InlineError — small intentional
 *  duplication rather than a cross-domain import, same rationale as those two. */
function InlineError({ children }: { children: React.ReactNode }) {
  return <p className="mt-2 font-accent text-xs text-coral">{children}</p>;
}

export interface NameSectionProps {
  userId: string;
  initialFirstName: string | null;
}

/**
 * The name Today greets you by.
 *
 * It exists here and not only in onboarding because every account that predates the column has
 * no name and no other way to acquire one — including the people testing this. A field that can
 * only be filled during a wizard you have already finished is a field most existing users can
 * never reach.
 *
 * Clearing it is a supported answer, not an error: somebody who would rather not be greeted by
 * name empties the box and gets the plain greeting back.
 */
export function NameSection({ userId, initialFirstName }: NameSectionProps) {
  const [name, setName] = useState(initialFirstName ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setError(null);
    setSaved(false);
    // Empty becomes null rather than an empty string, so the greeting has one thing to test.
    const trimmed = name.trim();
    const { error: saveError } = await createClient()
      .from("user_profiles")
      .update({ first_name: trimmed || null })
      .eq("user_id", userId);
    setSaving(false);
    if (saveError) {
      setError("That didn't save. Please try again.");
      return;
    }
    setSaved(true);
  }

  return (
    <section>
      <h2 className="font-accent text-sm font-semibold tracking-wide text-ivory">Your name</h2>
      <p className="mt-1 font-body text-xs text-silver">
        Used to greet you on Today. Leave it empty if you&apos;d rather not be greeted by name.
      </p>
      <label className="mt-3 block">
        <span className="sr-only">First name</span>
        <input
          type="text"
          autoComplete="given-name"
          maxLength={40}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setSaved(false);
          }}
          className="w-full rounded-xl border border-line bg-ground px-3 py-2 font-body text-sm text-ivory"
        />
      </label>
      <div className="mt-3 flex items-center gap-3">
        <PrimaryButton onClick={save} disabled={saving}>
          {saving ? "Saving…" : "Save"}
        </PrimaryButton>
        {saved && <span className="font-accent text-xs text-silver">Saved</span>}
      </div>
      {error && <InlineError>{error}</InlineError>}
    </section>
  );
}
