import type { SVGProps } from "react";
const base = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
export const SunIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base} {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>;
export const MoonIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base} {...p}><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" /></svg>;
export const LockIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base} {...p}><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>;
export const GitHubIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base} {...p}><path d="M9 19c-4 1.3-4-2-6-2.5M15 21v-3.2a2.8 2.8 0 0 0-.8-2.2c2.7-.3 5.5-1.3 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.3 4.3 0 0 0-.1-3.2s-1-.3-3.3 1.3a11.4 11.4 0 0 0-6 0C6.7 2.9 5.7 3.2 5.7 3.2a4.3 4.3 0 0 0-.1 3.2A4.6 4.6 0 0 0 4.3 9.6c0 4.7 2.8 5.7 5.5 6A2.8 2.8 0 0 0 9 17.8V21" /></svg>;
/** Brand mark: a speech bubble with a lens. */
export const Mark = (p: SVGProps<SVGSVGElement>) => <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden {...p}><rect width="32" height="32" rx="9" fill="var(--primary)" /><circle cx="14.5" cy="14.5" r="6" fill="none" stroke="var(--primary-foreground)" strokeWidth="2" /><path d="M19 19l5 5" stroke="var(--primary-foreground)" strokeWidth="2.2" strokeLinecap="round" /><path d="M11.5 14.5h6" stroke="var(--primary-foreground)" strokeWidth="1.6" strokeLinecap="round" /></svg>;
export const CheckIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base} {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
export const DownloadIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base} {...p}><path d="M12 4v11M7 11l5 5 5-5M5 20h14" /></svg>;
export const MailIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base} {...p}><rect x="3.5" y="5.5" width="17" height="13" rx="2" /><path d="M4 7l8 6 8-6" /></svg>;
export const FormIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base} {...p}><rect x="5" y="3.5" width="14" height="17" rx="2" /><path d="M8.5 8h7M8.5 12h7M8.5 16h4" /></svg>;
export const HeroArt = (p: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 420 210" role="img" aria-label="Illustration: an inbound lead card is scored on three bars, fit, intent and urgency, then becomes a CRM record that waits for a person's approval" {...p}>
    <rect x="8" y="30" width="110" height="130" rx="12" fill="var(--card)" stroke="var(--border)" strokeWidth="1.5" />
    <circle cx="32" cy="58" r="12" fill="var(--primary)" opacity=".9" />
    <rect x="52" y="50" width="52" height="7" rx="3.5" fill="var(--foreground)" opacity=".7" /><rect x="52" y="63" width="36" height="5" rx="2.5" fill="var(--muted-foreground)" opacity=".5" />
    {[88, 102, 116, 130].map((y, i) => <rect key={y} x="22" y={y} width={i === 3 ? 56 : 84} height="5" rx="2.5" fill="var(--muted-foreground)" opacity=".4" />)}
    <path d="M122 95h30" stroke="var(--primary)" strokeWidth="1.8" strokeDasharray="4 4" />
    <rect x="156" y="14" width="124" height="162" rx="12" fill="var(--card)" stroke="var(--border)" strokeWidth="1.5" />
    {[["fit", 0.9], ["intent", 0.7], ["urgency", 0.45]].map(([k, v], n) => (
      <g key={k as string}><text x="170" y={50 + n * 40} fontSize="11" fontFamily="var(--font-mono)" fill="var(--muted-foreground)">{k as string}</text>
        <rect x="170" y={57 + n * 40} width="96" height="9" rx="4.5" fill="var(--muted)" /><rect x="170" y={57 + n * 40} width={96 * (v as number)} height="9" rx="4.5" fill="var(--primary)" opacity={1 - n * 0.2} /></g>
    ))}
    <text x="170" y="164" fontSize="12" fontFamily="var(--font-mono)" fill="var(--foreground)">score 82 · Hot</text>
    <path d="M284 95h30" stroke="var(--primary)" strokeWidth="1.8" strokeDasharray="4 4" /><path d="M310 89l8 6-8 6" fill="none" stroke="var(--primary)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="322" y="40" width="92" height="110" rx="12" fill="var(--card)" stroke="var(--border)" strokeWidth="1.5" strokeDasharray="5 4" />
    {[62, 80, 98].map((y) => <rect key={y} x="334" y={y} width="68" height="6" rx="3" fill="var(--muted-foreground)" opacity=".4" />)}
    <circle cx="368" cy="128" r="11" fill="none" stroke="var(--ok)" strokeWidth="2" /><path d="M362 128l4.5 4.5 8-9" fill="none" stroke="var(--ok)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
