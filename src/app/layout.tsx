import type { Metadata } from "next";
import { Suspense } from "react";
import { SITE_URL } from "@/lib/site";
import { Archivo, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { TabBar } from "@/components/layout/nav-links";
import { FlashNotice } from "@/components/layout/flash-notice";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { MotionProvider } from "@/components/motion/motion-provider";
import "./globals.css";

/** Headings and display type. Variable width: `.type-condensed` narrows it like a printed tag. */
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
});

/** Body text. */
const plexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin"],
  axes: ["wdth"],
});

/** Prices, dates and tag codes, like the numbers stamped on a rental ticket. */
const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  // Makes share-card and canonical URLs absolute.
  metadataBase: new URL(SITE_URL),
  title: {
    default: "GearLoop — Rent gadgets from people near you",
    template: "%s · GearLoop",
  },
  description:
    "Rent cameras, consoles, drones and more from verified owners in Ahmedabad. Pay per day, get your deposit back on return.",
  openGraph: { siteName: "GearLoop", locale: "en_IN", type: "website" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${archivo.variable} ${plexSans.variable} ${plexMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <SiteHeader />
        <Suspense fallback={null}>
          <FlashNotice />
        </Suspense>
        <main className="flex-1">
          <MotionProvider>{children}</MotionProvider>
        </main>
        <SiteFooter />
        {/* Reads the address: streams in on routes that only know it at request time. */}
        <Suspense fallback={null}>
          <TabBar />
        </Suspense>
      </body>
    </html>
  );
}
