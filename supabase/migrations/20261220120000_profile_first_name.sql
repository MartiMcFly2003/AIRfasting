-- Somewhere to keep the name the app greets somebody by.
--
-- It was never collected. Today's screen opens with "Good morning" and nothing else, which is
-- correct but anonymous, and the one place in the app where using a name is worth more than it
-- costs: the first line of the first screen, once a day.
--
-- Nullable, and the greeting omits it when it is null rather than falling back to a placeholder
-- or to the local part of an email address. Nobody is "Hello, martina.ehnes". The accounts that
-- exist today have no name and will simply keep the plain greeting until they set one.
--
-- First name only. A full legal name is more than a greeting needs, and under the GDPR the
-- less of it we hold the better -- this is ordinary personal data under Art. 6(1)(b), not a
-- special category, and there is no reason to let it grow into an identity document.

alter table public.user_profiles
  add column if not exists first_name text;

-- Written from the browser during onboarding and from Settings, so it needs an explicit column
-- privilege: the blanket update grant was revoked in 20260930140000_lock_billing_columns, and a
-- new column is locked until somebody decides it should not be. See that migration for why.
grant insert (first_name) on public.user_profiles to authenticated;
grant update (first_name) on public.user_profiles to authenticated;
