import Link from "next/link";
import type { ReactNode } from "react";
import { ThemeToggle } from "./theme-toggle";
import { GitHubIcon } from "./icons";

const link = "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md px-3 text-sm hover:bg-muted";

export function SiteShell({ repo, children }: { repo: string; children: ReactNode }) {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground">Skip to content</a>
      <header className="rail border-b border-border bg-sidebar">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="group shrink-0" aria-label="LeadLens AI home">
            <span className="font-display block text-3xl leading-none">Lead<em className="text-primary">Lens</em></span>
            {/* The wordmark is underlined by a score: fit, intent, urgency. */}
            <span aria-hidden className="segments mt-1.5 flex h-1 w-full"><i className="w-2/5" style={{ background: "var(--s-fit)" }} /><i className="w-2/5" style={{ background: "var(--s-int)" }} /><i className="w-1/5" style={{ background: "var(--s-urg)" }} /></span>
          </Link>
          <nav aria-label="Site" className="flex items-center gap-1 sm:gap-2">
            <Link href="/#how" className={`${link} max-md:hidden`}>Tiers and targets</Link>
            <a href={repo} target="_blank" rel="noopener noreferrer" className={link}><GitHubIcon /><span className="max-sm:sr-only">GitHub</span></a>
            <ThemeToggle />
            <Link href="/signin/" className="inline-flex min-h-11 items-center whitespace-nowrap rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground">Open demo</Link>
          </nav>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
      <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        Built by <a className="inline-flex min-h-11 items-center underline" href="https://akshay.ceo/" target="_blank" rel="noopener">Akshay Kumar</a> — available for freelance AI &amp; full-stack projects. Open-source (MIT) portfolio demo.
      </footer>
    </>
  );
}
