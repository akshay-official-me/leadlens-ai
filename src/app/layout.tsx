import type { Metadata } from "next";
import { Bricolage_Grotesque, Hanken_Grotesk, JetBrains_Mono } from "next/font/google";
import { AISettingsProvider } from "@/lib/ai-settings";
import { themeInitScript } from "@/components/kit/theme-toggle";
import "./globals.css";

// next/font fetches these free fonts at build time and self-hosts them: no CDN request at runtime.
const sans = Hanken_Grotesk({ variable: "--font-hanken", subsets: ["latin"] });
const display = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"] });
const mono = JetBrains_Mono({ variable: "--font-jb-mono", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: "LeadLens AI: explainable lead scoring with human approval (demo)",
  description: "Portfolio demo: score inbound leads on fit, intent and urgency with reasons, draft a reply, prepare a CRM record, and approve before anything is sent or written. Sample data, bring your own key.",
  icons: { icon: "/icon.svg" },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable} ${mono.variable} h-full antialiased`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeInitScript }} /></head>
      <body className="flex min-h-full flex-col"><AISettingsProvider>{children}</AISettingsProvider></body>
    </html>
  );
}
