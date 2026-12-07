import Stripe from "stripe";

let client: Stripe | null = null;

/**
 * The Stripe client, created on first use rather than on import.
 *
 * `new Stripe(undefined)` throws immediately, and five routes import this module, so
 * a build whose environment had no STRIPE_SECRET_KEY died during module evaluation
 * and took the entire deployment with it — not the billing routes, the whole thing.
 * That is what happened to every preview deployment: the live secret key is scoped to
 * production, as it should be, so preview had nothing to construct this with.
 *
 * Deferring the construction means a missing key is now felt at the moment someone
 * actually reaches for Stripe, and nowhere else. The proxy exists so the five call
 * sites keep reading `stripe.checkout.sessions.create(...)` as before; it only
 * intercepts the first property lookup and hands back the real client's own objects.
 */
export const stripe = new Proxy({} as Stripe, {
  get(_target, property) {
    if (!client) {
      const key = process.env.STRIPE_SECRET_KEY;
      if (!key) {
        throw new Error("STRIPE_SECRET_KEY is not set in this environment");
      }
      client = new Stripe(key);
    }
    return Reflect.get(client, property, client);
  },
});
