import type { SVGProps } from "react";
const base = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
export const SunIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base} {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>;
export const MoonIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base} {...p}><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" /></svg>;
export const LockIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base} {...p}><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>;
export const GitHubIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base} {...p}><path d="M9 19c-4 1.3-4-2-6-2.5M15 21v-3.2a2.8 2.8 0 0 0-.8-2.2c2.7-.3 5.5-1.3 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.3 4.3 0 0 0-.1-3.2s-1-.3-3.3 1.3a11.4 11.4 0 0 0-6 0C6.7 2.9 5.7 3.2 5.7 3.2a4.3 4.3 0 0 0-.1 3.2A4.6 4.6 0 0 0 4.3 9.6c0 4.7 2.8 5.7 5.5 6A2.8 2.8 0 0 0 9 17.8V21" /></svg>;
/** Brand mark: a score dial, ring with a signal arc. */
export const Mark = (p: SVGProps<SVGSVGElement>) => <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden {...p}><circle cx="16" cy="16" r="16" fill="#0e1a1f" /><circle cx="16" cy="16" r="8.5" fill="none" stroke="#2a3b44" strokeWidth="3.4" /><path d="M16 7.5a8.5 8.5 0 1 1-8.5 8.5" fill="none" stroke="#c8f55a" strokeWidth="3.4" strokeLinecap="round" /></svg>;
export const CheckIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base} {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
export const DownloadIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base} {...p}><path d="M12 4v11M7 11l5 5 5-5M5 20h14" /></svg>;
export const MailIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base} {...p}><rect x="3.5" y="5.5" width="17" height="13" rx="2" /><path d="M4 7l8 6 8-6" /></svg>;
export const FormIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base} {...p}><rect x="5" y="3.5" width="14" height="17" rx="2" /><path d="M8.5 8h7M8.5 12h7M8.5 16h4" /></svg>;
/** Score dial: ring that sweeps to the total. The number is real text, not part of the image. */
export function ScoreDial({ total, label }: { total: number; label: string }) {
  const r = 52, c = 2 * Math.PI * r, len = (Math.max(0, Math.min(100, total)) / 100) * c;
  return (
    <div className="relative mx-auto h-36 w-36" role="img" aria-label={label}>
      <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90" aria-hidden>
        <circle cx="64" cy="64" r={r} fill="none" stroke="var(--muted)" strokeWidth="12" />
        {[0, 25, 50, 75].map((t) => <circle key={t} cx="64" cy="64" r={r + 9} fill="none" stroke="var(--border)" strokeWidth="2" strokeDasharray={`1.2 ${(2 * Math.PI * (r + 9)) / 4 - 1.2}`} strokeDashoffset={-((t / 100) * 2 * Math.PI * (r + 9))} />)}
        <circle key={total} className="dial-arc" cx="64" cy="64" r={r} fill="none" stroke="var(--primary)" strokeWidth="12" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - len} style={{ "--len": c, "--off": c - len } as React.CSSProperties} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center"><span className="num text-4xl font-medium leading-none">{total}</span><span className="num mt-1 text-[11px] uppercase tracking-widest text-muted-foreground">of 100</span></div>
    </div>
  );
}
