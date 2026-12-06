import type { Metadata } from "next";
import { Playfair_Display, Inter, DM_Sans } from "next/font/google";
import { CookieConsentBanner } from "@/components/legal/CookieConsentBanner";
import { Footer } from "@/components/legal/Footer";
import "./globals.css";

/**
 * Pearl Halo sets its headings in a high-contrast serif with true lowercase — "Good morning",
 * "Your rhythm", "16h". Cinzel, which this replaces, is a Roman capitals face: it has no real
 * lowercase, so it could not set those lines at all.
 *
 * Playfair Display is a stand-in chosen for shape rather than identity. If the mockups use a
 * licensed face, swapping it is this one declaration.
 */
const headingSerif = Playfair_Display({
  variable: "--font-heading-serif",
  weight: ["400", "500"],
  subsets: ["latin"],
});

const inter = Inter({
  variable: "--font-inter",
  weight: "300",
  subsets: ["latin"],
});

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  weight: "500",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AIRfasting",
  description: "A cycle-aware fasting calendar.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${headingSerif.variable} ${inter.variable} ${dmSans.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-obsidian text-ivory">
        {children}
        <Footer />
        <CookieConsentBanner />
      </body>
    </html>
  );
}
