import type { Metadata } from "next";
import { Instrument_Serif, Schibsted_Grotesk, IBM_Plex_Mono } from "next/font/google";
import { AISettingsProvider } from "@/lib/ai-settings";
import { ThemeKeeper, themeInitScript } from "@/components/kit/theme-toggle";
import "./globals.css";

// next/font fetches these free fonts at build time and self-hosts them: no CDN request at runtime.
const sans = Schibsted_Grotesk({ variable: "--font-schibsted", subsets: ["latin"] });
const display = Instrument_Serif({ variable: "--font-instrument", subsets: ["latin"], weight: "400" });
const mono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: "LeadLens AI: explainable lead scoring with human approval (demo)",
  description: "Portfolio demo: score inbound leads on fit, intent and urgency with reasons, draft a reply, prepare a CRM record, and approve before anything is sent or written. Sample data, bring your own key.",
  icons: { icon: "/icon.svg" },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable} ${mono.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="flex min-h-full flex-col">
        {/* Keep this in <body>: a hand-written <head> here made React hydrate <body> from inside <head> on some loads (#418). */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <ThemeKeeper />
        <AISettingsProvider>{children}</AISettingsProvider>
      </body>
    </html>
  );
}
