import type { Metadata, Viewport } from "next";
import { Figtree, Instrument_Serif, Space_Grotesk } from "next/font/google";
import { CookieConsentBanner } from "@/components/legal/CookieConsentBanner";
import { Footer } from "@/components/legal/Footer";
import "./globals.css";

/**
 * The three faces of the design, all Google-hosted and open-licensed. They are named here by
 * the job they do, not by the family doing it — the same reason the colours are tokens. A
 * later change of mind is these three declarations and nothing else.
 *
 * Headings are a high-contrast serif with true lowercase, for "Good morning", "Your rhythm",
 * "16h". Instrument Serif ships a single weight, which is all the headings ask for: none of
 * them carries a weight utility.
 *
 * Body is running prose — the paragraphs that explain a phase or a fast. Figtree is humanist
 * and stays readable at the small sizes those sit at.
 *
 * Accent is the interface itself: buttons, links, badges, and the tracked uppercase labels on
 * the calendar. Space Grotesk has the squarer, more deliberate shapes that suits.
 */
const headingSerif = Instrument_Serif({
  variable: "--font-heading-serif",
  weight: "400",
  subsets: ["latin"],
});

const bodySans = Figtree({
  variable: "--font-body-sans",
  // 300 is the running weight, as it was before; 600 is here because one line of body copy
  // asks for semibold and was being faked by the browser.
  weight: ["300", "600"],
  subsets: ["latin"],
});

const accentSans = Space_Grotesk({
  variable: "--font-accent-sans",
  // No 400 on purpose. DM Sans was loaded at 500 alone, so every unweighted button and
  // label has been rendering at 500 all along; adding a 400 here would quietly lighten
  // the whole interface. Leaving it out keeps the weight the design was approved at, and
  // 600 and 700 are real now rather than synthesised — smeared rather than drawn.
  weight: ["500", "600", "700"],
  subsets: ["latin"],
});

/**
 * Shared links had no picture and no words beyond the title, so AIRfasting arrived in a
 * WhatsApp thread as a bare grey rectangle. People will be sharing it from launch.
 *
 * metadataBase is required, not decorative: a relative openGraph image with no base is a
 * build error, and the absolute URL it composes is what the scrapers fetch. Same env var and
 * same localhost fallback as the cron routes, so there is one answer to "where does this app
 * live" rather than two that can drift.
 */
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "AIRfasting",
  description: "A cycle-aware fasting calendar.",
  openGraph: {
    type: "website",
    siteName: "AIRfasting",
    title: "AIRfasting",
    description:
      "Plan and track fasting days around your own body’s rhythm, whatever stage of life you’re in.",
    url: "/",
    images: [{ url: "/share-card.jpg", width: 1600, height: 900, alt: "AIRfasting" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "AIRfasting",
    description:
      "Plan and track fasting days around your own body’s rhythm, whatever stage of life you’re in.",
    images: ["/share-card.jpg"],
  },
  // iOS reads these rather than the web manifest: without them an icon added to the
  // Home Screen still opens inside Safari, chrome and all. The title is what sits
  // under the icon, so it has to be short enough not to be truncated.
  appleWebApp: {
    capable: true,
    title: "AIR",
    statusBarStyle: "default",
  },
};

/**
 * themeColor belongs on the viewport export, not on metadata — Next moved it, and
 * setting it in the old place silently does nothing. The pearl ground, so the phone
 * status bar carries on from the top of the app instead of cutting a band across it.
 */
export const viewport: Viewport = {
  themeColor: "#f2efe7",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${headingSerif.variable} ${bodySans.variable} ${accentSans.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-obsidian text-ivory">
        {children}
        <Footer />
        <CookieConsentBanner />
      </body>
    </html>
  );
}
