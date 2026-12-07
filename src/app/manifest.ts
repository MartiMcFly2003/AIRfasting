import type { MetadataRoute } from "next";

/**
 * What turns app.airfasting.com from a page into something that lives on a phone.
 *
 * Without this file, "Add to Home Screen" produces a Safari bookmark with a guessed
 * icon that opens inside the browser. With it, the app gets its own icon, opens
 * full-screen with no address bar, and — on iPhone, only once it has been added to the
 * Home Screen — becomes able to receive push notifications at all.
 *
 * `start_url` is /today rather than /, because / is the marketing page and this is the
 * icon someone taps every morning. /today sends a signed-out visitor to /log-in and
 * someone without a track to /onboarding, so it is the right door in every state.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "AIRfasting",
    short_name: "AIR",
    description: "A cycle-aware fasting calendar.",
    lang: "en",
    start_url: "/today",
    scope: "/",
    display: "standalone",
    // The layouts are built for a phone held upright; letting it rotate would stretch
    // them rather than reflow them.
    orientation: "portrait",
    // The pearl ground, so the launch screen is the colour the app itself opens into
    // instead of flashing white first.
    background_color: "#f2efe7",
    theme_color: "#f2efe7",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      // Android crops a maskable icon to a shape of its own choosing, so this one holds
      // the same art inset to 80% — anything in the outer fifth can be cut away.
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
