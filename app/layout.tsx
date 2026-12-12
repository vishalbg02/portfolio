import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Space_Grotesk } from "next/font/google";
import { MobileDock } from "@/components/layout/MobileDock";
import { Nav } from "@/components/layout/Nav";
import { Footer } from "@/components/layout/Footer";
import { SkipLink } from "@/components/layout/SkipLink";
import { ClickTracker } from "@/components/analytics/ClickTracker";
import { VercelAnalytics } from "@/components/analytics/VercelAnalytics";
import { GridHost } from "@/components/grid/GridHost";
import { Omnibar } from "@/components/grid/Omnibar";
import { ProofHost } from "@/components/ProofHost";
import { IdleHosts } from "@/components/layout/IdleHosts";
import { ToastHost } from "@/components/ui/ToastHost";
import { INTRO_SCRIPT } from "@/lib/intro/script";
import { PREFS_SCRIPT } from "@/lib/prefs";
import { CinemaLoader } from "@/components/cinema/CinemaLoader";
import { baseMetadata } from "@/lib/seo/metadata";
import "./globals.css";

const geistSans = Geist({ subsets: ["latin"], variable: "--font-geist-sans", display: "swap" });
const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
  preload: false,
});

const display = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display-face",
  display: "swap",
  weight: "variable",
  adjustFontFallback: true,
});

export const metadata: Metadata = baseMetadata;

export const viewport: Viewport = {
  themeColor: "#05070a",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en-IN"
      className={`${geistSans.variable} ${geistMono.variable} ${display.variable}`}
      data-theme="dark"
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREFS_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }} />
      </head>
      <body className="flex min-h-dvh flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-20">
        <div className="backdrop" aria-hidden="true" />
        <div className="scroll-progress" aria-hidden="true" />
        <SkipLink />
        <Nav />
        <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
          {children}
        </main>
        <Footer />
        <MobileDock />
        <GridHost />
        <Omnibar />
        <IdleHosts />
        <ProofHost />
        <ToastHost />
        <ClickTracker />
        <VercelAnalytics />
        <CinemaLoader />
        <div className="grain" aria-hidden="true" />
      </body>
    </html>
  );
}
